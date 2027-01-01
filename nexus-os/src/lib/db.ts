import postgres from "postgres";
import { env } from "./env";


const str = (oid: number) => ({ to: oid, from: [oid], serialize: (x: unknown) => String(x), parse: (x: string) => x });
const make = (url: string, max: number) =>
  postgres(url, {
    max, idle_timeout: 30, connect_timeout: 15, onnotice: () => {},
    prepare: process.env.DATABASE_PREPARE !== "0", // 0 con el pooler de transacciones de Supabase
    types: {
      numeric: { to: 1700, from: [1700, 20], serialize: (x: unknown) => String(x), parse: Number },
      date: str(1082),
      time: str(1083),
      timestamptz: { to: 1184, from: [1184], serialize: (x: unknown) => (x instanceof Date ? x.toISOString() : String(x)), parse: (x: string) => new Date(x).toISOString() },
    },
  });
type Sql = ReturnType<typeof make>;
const g = globalThis as unknown as { __nexusSql?: Sql };
/** Conexión con el rol dueño: sólo identidad, colas y tareas del sistema. Los datos del usuario pasan por `as()`.
 *  No conecta hasta la primera consulta, así que compilar no requiere base de datos. */
export const sql: Sql = (g.__nexusSql ??= make(process.env.DATABASE_URL || "postgres://falta-DATABASE_URL/", 10));
export const listenSql = () => make(env.listenUrl, 1);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Tx = postgres.TransactionSql;
export type Ctx = { userId: string; demo: boolean; actor?: string; ip?: string };

/** Ejecuta con el rol restringido: RLS limita todo al usuario y al espacio (real o demostración). */
export function as<T>(ctx: Ctx, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`select set_config('app.user_id', ${ctx.userId}, true), set_config('app.demo', ${ctx.demo ? "on" : "off"}, true), set_config('role', 'nexus_app', true)`;
    return fn(tx);
  }) as Promise<T>;
}
export async function audit(ctx: Ctx, action: string, entity?: string, entityId?: string | null, detail: object = {}) {
  await as(ctx, (tx) => tx`insert into nexus.audit_log (actor, action, entity, entity_id, detail, ip)
    values (${ctx.actor ?? "usuario"}, ${action}, ${entity ?? null}, ${entityId ?? null}, ${tx.json(detail as never)}, ${ctx.ip ?? null})`);
}
export async function notify(ctx: Ctx, n: { title: string; body?: string; kind?: string; link?: string; dedupe?: string }) {
  await as(ctx, (tx) => tx`insert into nexus.notifications (title, body, kind, link, dedupe)
    values (${n.title}, ${n.body ?? null}, ${n.kind ?? "info"}, ${n.link ?? null}, ${n.dedupe ?? null}) on conflict do nothing`);
}
