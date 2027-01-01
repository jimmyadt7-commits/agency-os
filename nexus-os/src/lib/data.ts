// CRUD genérico validado por el registro de entidades, con efectos de dominio.
import { z } from "zod";
import { as, audit, notify, sql, type Ctx, type Row, type Tx } from "./db";
import { entity, type EntityKey, type Field } from "./entities";
import { AppError } from "./errors";
import { addMonths, addDays, today } from "./time";
import { award, revoke } from "./xp";
import { enqueue } from "./jobs";
import { parseSettings } from "./settings";

const isoDay = z.string().regex(/^\d{4}-\d\d-\d\d$/, "fecha no válida").refine((v) => !Number.isNaN(Date.parse(v)), "fecha no válida");
function rule(f: Field): z.ZodType {
  const n = z.coerce.number().finite().min(f.min ?? -1e12, `mínimo ${f.min}`).max(f.max ?? 1e12, `máximo ${f.max}`);
  switch (f.type) {
    case "number": case "percent": return n;
    case "money": return z.coerce.number().finite().min(-1e11).max(1e11);
    case "rating": return z.coerce.number().int().min(1).max(5);
    case "date": return isoDay;
    case "datetime": return z.iso.datetime({ offset: true });
    case "time": return z.string().regex(/^\d\d:\d\d(:\d\d)?$/, "hora no válida");
    case "bool": return z.boolean();
    case "tags": return z.array(z.string().trim().min(1).max(40)).max(30);
    case "ref": return z.uuid();
    case "url": return z.url({ protocol: /^https?$/, error: "enlace no válido" });
    case "email": return z.email("correo no válido");
    case "select": return z.coerce.string().refine((v) => f.options!.some((o) => o.v === v), "opción no válida");
    case "items": return z.array(z.object({ desc: z.string().trim().min(1).max(300), qty: z.coerce.number().min(0).max(1e6), price: z.coerce.number().min(0).max(1e10) })).max(100);
    case "steps": return z.array(z.string().trim().min(1).max(200)).max(50);
    case "markdown": return z.string().max(200_000);
    default: return z.string().trim().max(f.type === "textarea" ? 20_000 : 500);
  }
}
const blank = (v: unknown) => v === "" || v === undefined || v === null;
const schemas = new Map<string, z.ZodType<Row>>();
export function schemaFor(key: EntityKey, partial = false) {
  const id = `${key}:${partial}`;
  let s = schemas.get(id);
  if (!s) {
    const shape: Record<string, z.ZodType> = {};
    for (const f of entity(key).fields) {
      const hasDefault = f.default !== undefined;
      shape[f.key] = z.preprocess((v) => (blank(v) ? (f.required || (hasDefault && f.default !== "") ? undefined : f.type === "markdown" && f.default === "" ? "" : null) : v),
        partial ? (f.required || hasDefault ? rule(f).optional() : rule(f).nullish()) : f.required && !hasDefault ? rule(f) : rule(f).nullish());
    }
    s = z.object(shape) as unknown as z.ZodType<Row>;
    schemas.set(id, s);
  }
  return s;
}
function clean(key: EntityKey, raw: Row, partial: boolean): Row {
  const known = new Set(entity(key).fields.map((f) => f.key));
  const input = Object.fromEntries(Object.entries(raw).filter(([k]) => known.has(k)));
  const parsed = schemaFor(key, partial).parse(input);
  const out: Row = {};
  for (const f of entity(key).fields) {
    let v = parsed[f.key];
    if (partial && !(f.key in input)) continue;
    if (v === undefined || v === null) v = !partial && f.default !== undefined ? (f.default === "hoy" ? today() : f.default) : v ?? null;
    if (partial && v === null && (f.required || f.default !== undefined)) continue;
    out[f.key] = v;
  }
  return out;
}
const pack = (tx: Tx, key: EntityKey, d: Row) => {
  const json = new Set(entity(key).fields.filter((f) => f.type === "items" || f.type === "steps").map((f) => f.key));
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, json.has(k) ? tx.json(v) : v]));
};

// ───────── Reglas de dominio ─────────
async function before(tx: Tx, key: EntityKey, d: Row, prev: Row | null, ctx: Ctx) {
  if (key === "tasks" && d.status && d.status !== prev?.status) d.completed_at = d.status === "hecha" ? new Date() : null;
  if (key === "tasks" && d.priority) d.priority = Number(d.priority);
  if (key === "wishlist" && d.priority) d.priority = Number(d.priority);
  if (key === "deals" && d.stage && d.stage !== prev?.stage) {
    const closed = d.stage === "ganado" || d.stage === "perdido";
    d.closed_at = closed ? today() : null;
    if (closed) d.probability = d.stage === "ganado" ? 100 : 0;
  }
  if (key === "goals") {
    const g = { ...prev, ...d };
    const done = g.target_value >= g.start_value ? g.current_value >= g.target_value : g.current_value <= g.target_value;
    if (("current_value" in d || "target_value" in d) && g.status === "activa" && done && g.target_value !== g.start_value) d.status = "lograda";
  }
  if (key === "transactions") {
    const t = { ...prev, ...d };
    if (t.currency === "GTQ") d.rate = 1;
    else if (!d.rate && (!prev || "currency" in d || "rate" in d)) {
      const [u] = await sql`select settings from nexus.users where id = ${ctx.userId}`;
      d.rate = parseSettings(u?.settings).usdRate;
    } else if (!d.rate) delete d.rate;
    if (t.kind === "transferencia" && (!t.account_id || !t.to_account_id || t.account_id === t.to_account_id)) throw new AppError("Una transferencia necesita dos cuentas distintas.");
    if (t.kind !== "transferencia" && t.to_account_id) d.to_account_id = null;
  }
  if (key === "biz_docs") {
    const b = { ...prev, ...d };
    const items = (b.items ?? []) as { qty: number; price: number }[];
    if (items.length) d.total = Math.round(items.reduce((s, i) => s + i.qty * i.price, 0) * (1 + Number(b.tax_rate || 0) / 100) * 100) / 100;
    else if (d.total == null) d.total = prev?.total ?? 0;
    if (!b.number) {
      const p = { propuesta: "PRO", cotizacion: "COT", contrato: "CON", factura: "FAC" }[b.kind as string], y = today().slice(0, 4);
      const [m] = await tx`select coalesce(max(substring(number from '\\d+$')::int), 0) + 1 as n from nexus.biz_docs where number like ${`${p}-${y}-%`}`;
      d.number = `${p}-${y}-${String(m!.n).padStart(3, "0")}`;
    }
  }
}
async function after(ctx: Ctx, key: EntityKey, row: Row, prev: Row | null) {
  const became = (k: string, v: unknown) => row[k] === v && prev?.[k] !== v;
  if (key === "tasks") {
    if (became("status", "hecha")) await award(ctx, "tarea", row.id, `Tarea: ${row.title}`, row.priority);
    else if (prev?.status === "hecha" && row.status !== "hecha") await revoke(ctx, "tarea", row.id);
    if (row.remind_at !== (prev?.remind_at ?? null)) {
      await sql`update nexus.jobs set status = 'cancelado' where user_id = ${ctx.userId} and dedupe = ${`tarea:${row.id}`} and status = 'en_cola'`;
      if (row.remind_at && row.status !== "hecha") await enqueue(ctx, "recordatorio", { taskId: row.id }, { runAt: new Date(row.remind_at), dedupe: `tarea:${row.id}` });
    }
  }
  if (key === "goals" && became("status", "lograda")) { await award(ctx, "objetivo", row.id, `Objetivo: ${row.title}`); await notify(ctx, { title: "Objetivo logrado", body: row.title, kind: "logro", link: "/metas", dedupe: `meta:${row.id}` }); }
  if (!prev && key === "habit_logs") await award(ctx, "habito", row.id, "Hábito cumplido");
  if (!prev && key === "pomodoros") await award(ctx, "enfoque", row.id, `Enfoque: ${row.minutes} min`);
  if (!prev && key === "workouts") await award(ctx, "entrenamiento", row.id, `Entrenamiento: ${row.kind}`);
  if (!prev && key === "journal") await award(ctx, "diario", row.id, "Entrada de diario");
  if (key === "learning" && became("status", "terminado")) await award(ctx, "aprendizaje", row.id, `Aprendizaje: ${row.title}`);
  if (key === "biz_docs" && row.kind === "factura" && became("status", "pagado") && row.total > 0) {
    const source = `factura:${row.id}`;
    const [x] = await as(ctx, (tx) => tx`select 1 from nexus.transactions where source = ${source}`);
    if (!x) {
      const t = await create(ctx, "transactions", { kind: "ingreso", amount: row.total, currency: row.currency, day: today(), description: `Pago de ${row.number}: ${row.title}`, scope: "negocio", client_id: row.client_id, project_id: row.project_id });
      await as(ctx, (tx) => tx`update nexus.transactions set source = ${source} where id = ${t.id}`);
    }
  }
  if (!prev && key === "clients" && row.status === "prospecto") await enqueue(ctx, "evento", { event: "prospecto.nuevo", data: { id: row.id, nombre: row.name, empresa: row.company } });
  if (key === "deals" && became("stage", "ganado")) await enqueue(ctx, "evento", { event: "oportunidad.ganada", data: { id: row.id, titulo: row.title, valor: row.value } });
}

// ───────── Operaciones ─────────
export type Query = { q?: string; where?: Record<string, string>; from?: string; to?: string; limit?: number; offset?: number };
export async function list(ctx: Ctx, key: EntityKey, { q, where = {}, from, to, limit = 200, offset = 0 }: Query = {}) {
  const e = entity(key), cols = new Map(e.fields.map((f) => [f.key, f]));
  return as(ctx, async (tx) => {
    let cond = tx`true`;
    for (const [k, v] of Object.entries(where)) {
      if (!cols.has(k) && k !== "id") throw new AppError(`Filtro desconocido: ${k}`);
      cond = v === "null" ? tx`${cond} and ${tx(k)} is null` : v.startsWith("!") ? tx`${cond} and ${tx(k)}::text <> ${v.slice(1)}` : tx`${cond} and ${tx(k)}::text = ${v}`;
    }
    if (e.date && from) cond = tx`${cond} and ${tx(e.date)} >= ${from}`;
    if (e.date && to) cond = tx`${cond} and ${tx(e.date)} <= ${to}`;
    if (q && e.search?.length) {
      const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
      cond = tx`${cond} and (${e.search.map((c, i) => (i ? tx`or ${tx(c)} ilike ${like}` : tx`${tx(c)} ilike ${like}`)).reduce((a, b) => tx`${a} ${b}`)})`;
    }
    return tx`select * from ${tx(`nexus.${key}`)} where ${cond} order by ${tx.unsafe(e.sort)} limit ${Math.min(limit, 2000)} offset ${offset}` as Promise<Row[]>;
  });
}
export async function get(ctx: Ctx, key: EntityKey, id: string): Promise<Row> {
  const [r] = await as(ctx, (tx) => tx`select * from ${tx(`nexus.${key}`)} where id = ${z.uuid().parse(id)}`);
  if (!r) throw new AppError("No encontrado", 404);
  return r;
}
export async function create(ctx: Ctx, key: EntityKey, raw: Row): Promise<Row> {
  const d = clean(key, raw, false);
  const row = await as(ctx, async (tx) => {
    await before(tx, key, d, null, ctx);
    const [r] = await tx`insert into ${tx(`nexus.${key}`)} ${tx(pack(tx, key, d))} returning *`;
    return r as Row;
  });
  await after(ctx, key, row, null);
  await audit(ctx, "crear", key, row.id, { titulo: row[entity(key).title] ?? null });
  return row;
}
export async function update(ctx: Ctx, key: EntityKey, id: string, raw: Row): Promise<Row> {
  const d = clean(key, raw, true), prev = await get(ctx, key, id);
  const row = await as(ctx, async (tx) => {
    await before(tx, key, d, prev, ctx);
    if (!Object.keys(d).length) return prev;
    const [r] = await tx`update ${tx(`nexus.${key}`)} set ${tx(pack(tx, key, d))} where id = ${id} returning *`;
    if (!r) throw new AppError("No encontrado", 404);
    return r as Row;
  });
  await after(ctx, key, row, prev);
  await audit(ctx, "editar", key, id, { titulo: row[entity(key).title] ?? null, campos: Object.keys(d) });
  return row;
}
export async function remove(ctx: Ctx, key: EntityKey, id: string) {
  const prev = await get(ctx, key, id);
  await as(ctx, (tx) => tx`delete from ${tx(`nexus.${key}`)} where id = ${id}`);
  const src = ({ tasks: "tarea", habit_logs: "habito", pomodoros: "enfoque", workouts: "entrenamiento", journal: "diario", goals: "objetivo", learning: "aprendizaje" } as Row)[key];
  if (src) await revoke(ctx, src, id);
  await audit(ctx, "eliminar", key, id, { titulo: prev[entity(key).title] ?? null });
  return prev;
}
/** Avanza la próxima fecha de un cobro periódico. */
export const nextCycle = (day: string, cycle: string) => (cycle === "semanal" ? addDays(day, 7) : addMonths(day, cycle === "anual" ? 12 : 1));
