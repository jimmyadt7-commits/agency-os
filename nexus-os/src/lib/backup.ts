// Respaldos cifrados (AES-256-GCM) y exportación legible. Un respaldo sólo se abre con NEXUS_MASTER_KEY.
import { gunzipSync, gzipSync } from "node:zlib";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, basename } from "node:path";
import { open, seal, sha256 } from "./crypto";
import { as, sql, type Ctx, type Row } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { enqueue } from "./jobs";
import { parts } from "./time";

const KEEP = 14, SKIP = ["backups", "jobs", "challenges", "sessions", "passkeys", "attempts"];
const AAD = "respaldo:v1";
/** Tablas del usuario en orden de dependencias. */
async function tables(): Promise<{ name: string; generated: string[] }[]> {
  const ts = await sql`select c.table_name as name from information_schema.columns c where c.table_schema = 'nexus' and c.column_name = 'user_id' and c.table_name <> '_base'`;
  const gen = await sql`select table_name as t, column_name as c from information_schema.columns where table_schema = 'nexus' and is_generated = 'ALWAYS'`;
  const fks = await sql`select conrelid::regclass::text as a, confrelid::regclass::text as b from pg_constraint where contype = 'f' and connamespace = 'nexus'::regnamespace`;
  const strip = (s: string) => s.replace(/^nexus\./, "").replace(/"/g, ""), names = ts.map((t) => t.name as string).filter((n) => !SKIP.includes(n)).sort(), out: string[] = [];
  const visit = (n: string, path: string[]) => { if (out.includes(n) || path.includes(n)) return; for (const f of fks) if (strip(f.a) === n && strip(f.b) !== n && names.includes(strip(f.b))) visit(strip(f.b), [...path, n]); out.push(n); };
  names.forEach((n) => visit(n, []));
  return out.map((name) => ({ name, generated: gen.filter((g) => g.t === name).map((g) => g.c as string) }));
}
export async function dump(userId: string) {
  const data: Record<string, unknown[]> = {}; let rows = 0;
  const [u] = await sql`select to_jsonb(t) as r from nexus.users t where id = ${userId}`;
  for (const t of await tables()) { const xs = await sql`select to_jsonb(t) as r from ${sql(`nexus.${t.name}`)} t where user_id = ${userId} order by 1`; data[t.name] = xs.map((x) => x.r); rows += xs.length; }
  return { rows, body: { version: 1, at: new Date().toISOString(), user: u?.r as Row, data } };
}
export async function backup(ctx: Ctx) {
  const d = await dump(ctx.userId), box = seal(gzipSync(JSON.stringify(d.body)), AAD), p = parts();
  let file: string | null = `nexus-${p.day}-${p.time.replace(":", "")}-${sha256(box).slice(0, 8)}.nxb`, content: Buffer | null = null;
  try { await mkdir(env.backupDir, { recursive: true, mode: 0o700 }); await writeFile(join(env.backupDir, file), box, { mode: 0o600 }); }
  catch { file = null; content = box; } // sin disco (serverless): se guarda en la base de datos
  const [b] = await as(ctx, (tx) => tx`insert into nexus.backups (file, bytes, sha256, rows, content) values (${file}, ${box.length}, ${sha256(box)}, ${d.rows}, ${content}) returning id`);
  const old = await as(ctx, (tx) => tx`delete from nexus.backups where id in (select id from nexus.backups order by created_at desc offset ${KEEP}) returning file`);
  for (const o of old) if (o.file) await rm(join(env.backupDir, basename(o.file)), { force: true });
  return { id: b!.id as string, rows: d.rows, bytes: box.length };
}
export async function readBackup(ctx: Ctx, id: string) {
  const [b] = await as(ctx, (tx) => tx`select * from nexus.backups where id = ${id}`);
  if (!b) throw new AppError("Respaldo no encontrado", 404);
  const box: Buffer = b.content ?? (await readFile(join(env.backupDir, basename(b.file))).catch(() => { throw new AppError("El archivo del respaldo ya no está en el disco", 410); }));
  if (sha256(box) !== b.sha256) throw new AppError("El respaldo está dañado (la huella no coincide)", 409);
  return { name: (b.file as string) ?? `nexus-${id}.nxb`, box };
}
/** Restaura reemplazando todos los datos del usuario, en una sola transacción. */
export async function restore(userId: string, box: Buffer) {
  let body: Awaited<ReturnType<typeof dump>>["body"];
  try { body = JSON.parse(gunzipSync(open(box, AAD)).toString("utf8")); } catch { throw new AppError("No se pudo descifrar: el archivo no es un respaldo de NEXUS o se creó con otra clave maestra"); }
  const owner = body.user.id as string;
  // En una instalación nueva la cuenta toma la identidad del respaldo: las credenciales están cifradas para ella.
  const adopt = owner !== userId;
  if (adopt && (await sql`select count(*)::int as n from nexus.users`)[0]!.n !== 1) throw new AppError("Este respaldo pertenece a otra cuenta", 403);
  const ts = await tables(); let rows = 0;
  await sql.begin(async (tx) => {
    if (adopt) {
      const [me] = await tx`select * from nexus.users where id = ${userId}`; await tx`update nexus.users set email = ${`anterior:${userId}`} where id = ${userId}`;
      await tx`insert into nexus.users (id, email, name, password_hash) values (${owner}, ${me!.email}, ${me!.name}, ${me!.password_hash})`;
      for (const t of ["sessions", "passkeys"]) await tx`update ${tx(`nexus.${t}`)} set user_id = ${owner} where user_id = ${userId}`;
      await tx`delete from nexus.users where id = ${userId}`; userId = owner;
    }
    for (const t of [...ts].reverse()) await tx`delete from ${tx(`nexus.${t.name}`)} where user_id = ${userId}`;
    for (const t of ts) {
      const xs = ((body.data[t.name] ?? []) as Row[]).filter((r) => r.user_id === userId).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      if (!xs.length) continue;
      const cols = Object.keys(xs[0]!).filter((c) => !t.generated.includes(c)), list = cols.map((c) => `"${c}"`).join(", ");
      for (let i = 0; i < xs.length; i += 500) await tx.unsafe(`insert into nexus."${t.name}" (${list}) select ${list} from jsonb_populate_recordset(null::nexus."${t.name}", $1::jsonb)`, [xs.slice(i, i + 500) as never]);
      rows += xs.length;
    }
    // Los abonos restaurados disparan el ajuste de saldo: se repone el saldo original.
    for (const d of (body.data.debts ?? []) as Row[]) await tx`update nexus.debts set balance = ${d.balance}, status = ${d.status} where id = ${d.id} and user_id = ${userId}`;
    await tx`update nexus.users set settings = ${tx.json(body.user.settings)}, name = ${body.user.name} where id = ${userId}`;
  });
  // La cola no se respalda: se reprograman los recordatorios que aún no vencen.
  for (const t of await sql`select id, is_demo, remind_at from nexus.tasks where user_id = ${userId} and status <> 'hecha' and remind_at > now()`) await enqueue({ userId, demo: t.is_demo }, "recordatorio", { taskId: t.id }, { runAt: new Date(t.remind_at), dedupe: `tarea:${t.id}` });
  return { rows, at: body.at, userId };
}
const SECRET = ["secret", "token_hash", "webhook_hash", "password_hash", "public_key", "embedding"];
/** Exportación legible del espacio real, sin credenciales ni huellas. */
export async function exportJson(userId: string) {
  const d = await dump(userId), clean = (r: unknown) => Object.fromEntries(Object.entries(r as Row).filter(([k]) => !SECRET.includes(k)));
  return { ...d.body, user: clean(d.body.user), data: Object.fromEntries(Object.entries(d.body.data).map(([k, xs]) => [k, xs.map(clean)])) };
}
