import { as, notify, sql, type Ctx, type Row } from "./db";
import { addDays, today, weekStart } from "./time";
import { parseSettings } from "./settings";
import { DEFAULT_XP, ACHIEVEMENTS, levelOf } from "./levels";

/** Otorga experiencia una sola vez por origen. */
export async function award(ctx: Ctx, source: string, id: string, reason: string, factor = 1) {
  const [u] = await sql`select settings from nexus.users where id = ${ctx.userId}`;
  const base = parseSettings(u?.settings).xp[source] ?? DEFAULT_XP[source]?.points ?? 0;
  const points = source === "tarea" ? base * factor : base;
  if (!points) return;
  const before = await total(ctx);
  const [r] = await as(ctx, (tx) => tx`insert into nexus.xp_events (source, source_id, points, reason) values (${source}, ${id}, ${points}, ${reason}) on conflict do nothing returning id`);
  if (!r) return;
  const now = levelOf(before + points);
  if (now.level > levelOf(before).level) await notify(ctx, { title: `Subiste al nivel ${now.level}`, body: now.title, kind: "logro", link: "/progreso", dedupe: `nivel:${now.level}` });
  await achievements(ctx);
}
export const revoke = (ctx: Ctx, source: string, id: string) => as(ctx, (tx) => tx`delete from nexus.xp_events where source = ${source} and source_id = ${id}`);
export const total = async (ctx: Ctx) => Number((await as(ctx, (tx) => tx`select coalesce(sum(points), 0)::int as n from nexus.xp_events`))[0]!.n);

export async function achievements(ctx: Ctx) {
  const s = await stats(ctx);
  for (const a of ACHIEVEMENTS) {
    if (a.value(s) < a.goal) continue;
    const [r] = await as(ctx, (tx) => tx`insert into nexus.achievements (code) values (${a.code}) on conflict do nothing returning id`);
    if (r) await notify(ctx, { title: `Logro: ${a.name}`, body: a.detail, kind: "logro", link: "/progreso", dedupe: `logro:${a.code}` });
  }
}
export async function stats(ctx: Ctx) {
  const [r] = await as(ctx, (tx) => tx`select
    (select count(*)::int from nexus.tasks where status = 'hecha') as tareas,
    (select count(*)::int from nexus.habit_logs) as habitos,
    (select coalesce(sum(minutes), 0)::int from nexus.pomodoros) as enfoque,
    (select count(*)::int from nexus.goals where status = 'lograda') as objetivos,
    (select count(*)::int from nexus.workouts) as entrenos,
    (select count(*)::int from nexus.journal) as diario,
    (select count(*)::int from nexus.deals where stage = 'ganado') as ventas,
    (select count(*)::int from nexus.transactions) as movimientos`);
  return { ...(r as Row), racha: await streak(ctx) } as Stats;
}
export type Stats = Record<"tareas" | "habitos" | "enfoque" | "objetivos" | "entrenos" | "diario" | "ventas" | "movimientos" | "racha", number>;

/** Racha de días con actividad. Cada semana perdona un día sin actividad: no se pierde por un tropiezo. */
export async function streak(ctx: Ctx) {
  const rows = await as(ctx, (tx) => tx`select distinct ((created_at at time zone 'America/Guatemala')::date)::text as d from nexus.xp_events where created_at > now() - interval '400 days'`);
  return countStreak(new Set(rows.map((r) => r.d as string)));
}
export function countStreak(days: Set<string>, now = today()) {
  const graceUsed = new Set<string>();
  let d = now, n = 0;
  if (!days.has(d)) d = addDays(d, -1); // hoy aún puede cumplirse
  for (;;) {
    if (days.has(d)) n++;
    else {
      const w = weekStart(d);
      if (graceUsed.has(w) || n === 0 || !days.has(addDays(d, -1))) break;
      graceUsed.add(w);
    }
    d = addDays(d, -1);
  }
  return n;
}
