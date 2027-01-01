import { sql, type Ctx } from "./db";
/** Encola trabajo en segundo plano (Postgres + SKIP LOCKED). `dedupe` evita duplicados en cola. */
export async function enqueue(ctx: Ctx, kind: string, payload: object = {}, o: { runAt?: Date; max?: number; dedupe?: string } = {}) {
  const [r] = await sql`insert into nexus.jobs (user_id, is_demo, kind, payload, run_at, max_attempts, dedupe)
    values (${ctx.userId}, ${ctx.demo}, ${kind}, ${sql.json(payload as never)}, ${o.runAt ?? new Date()}, ${o.max ?? 3}, ${o.dedupe ?? null})
    on conflict do nothing returning id`;
  return r?.id as string | undefined;
}
