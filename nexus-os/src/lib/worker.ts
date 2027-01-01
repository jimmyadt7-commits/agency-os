// Procesador de la cola. Seguro con varios procesos a la vez: cada trabajo se toma con FOR UPDATE SKIP LOCKED.
import { as, notify, sql, type Ctx, type Row } from "./db";
import { AppError } from "./errors";
import { enqueue } from "./jobs";
import { runTask } from "./agents";
import { advance, fireEvent, scheduleDue } from "./automation/engine";
import { syncIntegration } from "./integrations";
import { fmtDateTime } from "./time";

type Job = Row & { id: string; kind: string; payload: Row };
const HANDLERS: Record<string, (ctx: Ctx, p: Row) => Promise<number | void>> = {
  agente: (ctx, p) => runTask(ctx, p as { taskId: string; depth?: number }),
  automatizacion: (ctx, p) => advance(ctx, p.runId, p.resume),
  evento: (ctx, p) => fireEvent(ctx, p.event, p.data),
  sync: async (ctx, p) => void (await syncIntegration(ctx, p.slug)),
  async recordatorio(ctx, p) {
    const [t] = await as(ctx, (tx) => tx`select title, due_at, status from nexus.tasks where id = ${p.taskId}`);
    if (t && t.status !== "hecha") await notify(ctx, { title: t.title, body: t.due_at ? `Vence el ${fmtDateTime(t.due_at)}` : undefined, kind: "recordatorio", link: "/tareas" });
  },
};
async function claim(): Promise<Job | undefined> {
  const [j] = await sql`update nexus.jobs set status = 'ejecutando', locked_at = now(), attempts = attempts + 1
    where id = (select id from nexus.jobs where status = 'en_cola' and run_at <= now() order by run_at for update skip locked limit 1) returning *`;
  return j as Job | undefined;
}
async function work(j: Job) {
  const ctx: Ctx = { userId: j.user_id, demo: j.is_demo, actor: "sistema" };
  const beat = setInterval(() => void sql`update nexus.jobs set locked_at = now() where id = ${j.id}`.catch(() => {}), 60_000);
  try {
    const h = HANDLERS[j.kind];
    if (!h) throw new AppError(`Tipo de trabajo desconocido: ${j.kind}`);
    const wait = await h(ctx, j.payload);
    if (wait) await sql`update nexus.jobs set status = 'en_cola', attempts = attempts - 1, run_at = now() + ${`${wait} minutes`}::interval, locked_at = null where id = ${j.id}`;
    else await sql`update nexus.jobs set status = 'hecho', finished_at = now(), last_error = null where id = ${j.id}`;
  } catch (e) {
    if (!(e instanceof AppError)) console.error("[trabajo]", j.kind, e);
    const msg = (e instanceof AppError ? e.message : "Error interno").slice(0, 500), again = j.attempts < j.max_attempts && e instanceof AppError === false;
    await sql`update nexus.jobs set status = ${again ? "en_cola" : "error"}, last_error = ${msg}, run_at = now() + ${`${30 * 4 ** (j.attempts - 1)} seconds`}::interval, finished_at = ${again ? null : new Date()} where id = ${j.id}`;
  } finally { clearInterval(beat); }
}
let lastClean = 0;
/** Programador: horarios, sincronización periódica, rescate de trabajos huérfanos y limpieza. */
export async function tick() {
  await scheduleDue();
  await sql`update nexus.jobs set status = case when attempts < max_attempts then 'en_cola' else 'error' end, last_error = 'El proceso se interrumpió', locked_at = null where status = 'ejecutando' and locked_at < now() - interval '5 minutes'`;
  const due = await sql`select user_id, slug from nexus.integrations where status = 'conectado' and slug in ('gmail', 'google_calendar') and (last_sync is null or last_sync < now() - interval '30 minutes')`;
  for (const i of due) await enqueue({ userId: i.user_id, demo: false }, "sync", { slug: i.slug }, { dedupe: `sync:${i.slug}`, max: 1 });
  if (Date.now() - lastClean > 3600e3) {
    lastClean = Date.now();
    await sql`delete from nexus.jobs where status in ('hecho', 'cancelado') and updated_at < now() - interval '7 days'`;
    await sql`delete from nexus.device_metrics where created_at < now() - interval '14 days'`;
    await sql`delete from nexus.challenges where expires_at < now()`;
    await sql`delete from nexus.notifications where read_at < now() - interval '60 days'`;
    await sql`with v as (update nexus.approvals set status = 'rechazada', result = 'Venció sin respuesta', decided_at = now() where status = 'pendiente' and expires_at < now() returning run_id, task_id)
      , r as (update nexus.automation_runs set status = 'cancelada', error = 'La aprobación venció', finished_at = now() where id in (select run_id from v)) update nexus.agent_tasks set status = 'cancelada', error = 'La aprobación venció', finished_at = now() where id in (select task_id from v)`;
  }
}
/** Procesa hasta `max` trabajos o hasta agotar `ms`. */
export async function drain(max = 20, ms = 25_000) {
  const end = Date.now() + ms; let n = 0;
  while (n < max && Date.now() < end) { const j = await claim(); if (!j) break; await work(j); n++; }
  return n;
}
export function loop(lanes = 3, every = 1500) {
  let on = true; const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const lane = async () => { while (on) { try { const j = await claim(); if (j) { await work(j); continue; } } catch (e) { console.error("[cola]", (e as Error).message); await sleep(5000); } await sleep(every); } };
  const clock = async () => { while (on) { try { await tick(); } catch (e) { console.error("[programador]", (e as Error).message); } await sleep(15_000); } };
  const all = Promise.all([clock(), ...Array.from({ length: lanes }, lane)]);
  return async () => { on = false; await Promise.race([all, sleep(10_000)]); };
}
