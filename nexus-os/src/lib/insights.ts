// Resúmenes de día y negocio, prioridades y planificación. Todo se calcula con datos registrados.
import { as, sql, type Ctx, type Row } from "./db";
import { addDays, diffDays, fmtDate, fmtTime, monthStart, parts, relDay, today, toUtc, weekday, weekStart } from "./time";
import { finance } from "./finance";
import { parseSettings } from "./settings";
import { monthly } from "./money";

export type Priority = { id: string; title: string; kind: "tarea" | "pago" | "seguimiento" | "proyecto"; score: number; reason: string; href: string };
export function scoreTask(t: Row, now = today()) {
  const why: string[] = [];
  let s = (t.priority ?? 2) * 15;
  if (t.priority >= 3) why.push(t.priority === 4 ? "urgente" : "prioridad alta");
  if (t.due_at) {
    const n = diffDays(parts(t.due_at).day, now);
    if (n < 0) { s += 50 + Math.min(20, -n * 2); why.push(`vencida ${relDay(parts(t.due_at).day, now)}`); }
    else if (n === 0) { s += 40; why.push("vence hoy"); }
    else if (n <= 2) { s += 25; why.push(`vence ${relDay(parts(t.due_at).day, now)}`); }
    else if (n <= 7) { s += 10; why.push(`vence ${relDay(parts(t.due_at).day, now)}`); }
  }
  if (t.status === "en_progreso") { s += 10; why.push("ya la empezaste"); }
  if (t.estimate_min && t.estimate_min <= 15) { s += 5; why.push("toma pocos minutos"); }
  return { score: s, reason: why.join(", ") || "sin fecha límite" };
}

export async function daySummary(ctx: Ctx) {
  const now = today(), start = toUtc(now), end = toUtc(addDays(now, 1)), ws = weekStart(now);
  const [[events, tasks, doneToday, habits, logs, focus, goals, projects, followups, mails], fin] = await Promise.all([
    as(ctx, async (tx) => Promise.all([
      tx`select * from nexus.events where starts_at < ${end} and ends_at >= ${start} order by all_day desc, starts_at` as unknown as Promise<Row[]>,
      tx`select * from nexus.tasks where status <> 'hecha' order by due_at asc nulls last, priority desc limit 300` as unknown as Promise<Row[]>,
      tx`select id, title, completed_at from nexus.tasks where status = 'hecha' and completed_at >= ${start}` as unknown as Promise<Row[]>,
      tx`select * from nexus.habits where active order by created_at` as unknown as Promise<Row[]>,
      tx`select habit_id, day, id from nexus.habit_logs where day >= ${ws}` as unknown as Promise<Row[]>,
      tx`select coalesce(sum(minutes), 0)::int as m from nexus.pomodoros where day = ${now}` as unknown as Promise<Row[]>,
      tx`select * from nexus.goals where status = 'activa' order by due_on asc nulls last limit 12` as unknown as Promise<Row[]>,
      tx`select p.*, c.name as client from nexus.projects p left join nexus.clients c on c.id = p.client_id where p.status in ('planificado','en_desarrollo','revision') order by p.due_on asc nulls last limit 12` as unknown as Promise<Row[]>,
      tx`select f.*, c.name as client from nexus.followups f left join nexus.clients c on c.id = f.client_id where not done and due_on <= ${addDays(now, 2)} order by due_on` as unknown as Promise<Row[]>,
      tx`select * from nexus.emails where important and unread order by received_at desc limit 8` as unknown as Promise<Row[]>,
    ])),
    finance(ctx),
  ]);
  const payments = fin.payments.filter((p) => p.direction === "pagar" && p.days <= 7);
  const priorities: Priority[] = [
    ...tasks.map((t) => ({ id: t.id, title: t.title, kind: "tarea" as const, href: "/tareas", ...scoreTask(t, now) })),
    ...payments.map((p) => ({ id: p.id, title: `Pagar ${p.name}`, kind: "pago" as const, href: "/finanzas?t=pagos", score: p.days < 0 ? 105 : p.days === 0 ? 95 : 70 - p.days * 5, reason: p.days < 0 ? `vencido ${relDay(p.day, now)}` : `vence ${relDay(p.day, now)}` })),
    ...followups.map((f) => ({ id: f.id, title: `${f.subject}${f.client ? ` · ${f.client}` : ""}`, kind: "seguimiento" as const, href: "/agency?t=seguimientos", score: f.due_on < now ? 82 : f.due_on === now ? 72 : 45, reason: `seguimiento ${relDay(f.due_on, now)}` })),
    ...projects.filter((p) => p.due_on && diffDays(p.due_on, now) <= 7).map((p) => ({ id: p.id, title: `Entregar ${p.name}`, kind: "proyecto" as const, href: "/agency?t=proyectos", score: diffDays(p.due_on, now) < 0 ? 90 : 68 - diffDays(p.due_on, now) * 3, reason: `entrega ${relDay(p.due_on, now)}, ${p.progress}% listo` })),
  ].sort((a, b) => b.score - a.score).slice(0, 8);

  const dueToday = tasks.filter((t) => t.due_at && parts(t.due_at).day <= now), overdue = dueToday.filter((t) => parts(t.due_at).day < now);
  const todayHabits: (Row & { doneToday: boolean; week: number })[] = habits.map((h) => ({ ...h, doneToday: logs.some((l) => l.habit_id === h.id && l.day === now), week: logs.filter((l) => l.habit_id === h.id).length }));
  // Productividad: promedio de lo que aplica hoy, sin castigar lo que no usas.
  const factors: { label: string; value: number; detail: string }[] = [];
  if (doneToday.length + dueToday.length) factors.push({ label: "Tareas", value: doneToday.length / (doneToday.length + dueToday.length), detail: `${doneToday.length} de ${doneToday.length + dueToday.length}` });
  if (habits.length) factors.push({ label: "Hábitos", value: todayHabits.filter((h) => h.doneToday).length / habits.length, detail: `${todayHabits.filter((h) => h.doneToday).length} de ${habits.length}` });
  if (focus[0]!.m) factors.push({ label: "Enfoque", value: Math.min(1, focus[0]!.m / 100), detail: `${focus[0]!.m} min` });
  const productivity = factors.length ? Math.round((factors.reduce((s, f) => s + f.value, 0) / factors.length) * 100) : null;
  return { day: now, events, tasks: tasks.slice(0, 40), openTasks: tasks.length, dueToday, overdue, doneToday, habits: todayHabits, focus: focus[0]!.m as number, goals, projects, followups, mails, payments, priorities, productivity, factors };
}
export type DaySummary = Awaited<ReturnType<typeof daySummary>>;

export async function business(ctx: Ctx) {
  const now = today(), ms = monthStart(now);
  const [u] = await sql`select settings from nexus.users where id = ${ctx.userId}`;
  const usd = parseSettings(u?.settings).usdRate, g = (n: number, c: string) => Number(n || 0) * (c === "USD" ? usd : 1);
  const [deals, clients, projects, docs, recurring, followups, tx, goals] = await as(ctx, async (t) => Promise.all([
    t`select d.*, c.name as client from nexus.deals d left join nexus.clients c on c.id = d.client_id`, t`select * from nexus.clients`,
    t`select p.*, c.name as client from nexus.projects p left join nexus.clients c on c.id = p.client_id where p.scope = 'negocio'`,
    t`select * from nexus.biz_docs`, t`select * from nexus.recurring where active`, t`select f.*, c.name as client from nexus.followups f left join nexus.clients c on c.id = f.client_id where not f.done order by f.due_on`,
    t`select kind, amount_gtq, day, client_id, project_id from nexus.transactions where scope = 'negocio'`, t`select * from nexus.goals where area = 'comercial'`,
  ])) as Row[][];
  const open = deals!.filter((d) => !["ganado", "perdido"].includes(d.stage)), won = deals!.filter((d) => d.stage === "ganado"), lost = deals!.filter((d) => d.stage === "perdido");
  const month = tx!.filter((x) => x.day >= ms && x.day <= now), total = (xs: Row[], k: string) => xs.filter((x) => x.kind === k).reduce((s, x) => s + x.amount_gtq, 0);
  const income = total(month, "ingreso"), expense = total(month, "gasto");
  const order = ["nuevo", "contactado", "propuesta", "negociacion", "ganado"];
  const reach = (i: number) => deals!.filter((d) => d.stage !== "perdido" && order.indexOf(d.stage) >= i).length;
  const profit = (key: "client_id" | "project_id", rows: Row[], name: string) => rows.map((r) => {
    const xs = tx!.filter((x) => x[key] === r.id), i = total(xs, "ingreso"), e = total(xs, "gasto");
    return { id: r.id as string, name: r[name] as string, income: i, expense: e, profit: i - e, margin: i ? Math.round(((i - e) / i) * 100) : null };
  }).filter((r) => r.income || r.expense).sort((a, b) => b.profit - a.profit);
  const invoices = docs!.filter((d) => d.kind === "factura" && !["pagado", "rechazado", "borrador"].includes(d.status));
  return {
    pipeline: open.reduce((s, d) => s + g(d.value, d.currency), 0), weighted: open.reduce((s, d) => s + (g(d.value, d.currency) * d.probability) / 100, 0), open: open.length,
    wonMonth: won.filter((d) => d.closed_at >= ms).reduce((s, d) => s + g(d.value, d.currency), 0), winRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : null, closed: won.length + lost.length,
    ticket: won.length ? won.reduce((s, d) => s + g(d.value, d.currency), 0) / won.length : null,
    mrr: recurring!.reduce((s, r) => s + monthly(g(r.amount, r.currency), r.cycle), 0), income, expense, margin: income ? Math.round(((income - expense) / income) * 100) : null,
    funnel: order.map((s, i) => ({ stage: s, count: reach(i) })), lost: lost.length,
    prospects: clients!.filter((c) => c.status === "prospecto"), activeClients: clients!.filter((c) => c.status === "activo").length,
    stale: clients!.filter((c) => c.status === "prospecto" && diffDays(now, c.last_contact ?? parts(c.created_at).day) >= 7),
    projects: projects!.filter((p) => !["entregado", "pausado"].includes(p.status)), delivered: projects!.filter((p) => p.status === "entregado").length,
    followups: followups!, invoices, pendingInvoices: invoices.reduce((s, d) => s + g(d.total - (d.advance_paid ? d.advance : 0), d.currency), 0), advances: docs!.filter((d) => d.advance > 0),
    byClient: profit("client_id", clients!, "name"), byProject: profit("project_id", projects!, "name"), goals: goals!,
  };
}
export type Business = Awaited<ReturnType<typeof business>>;

/** Acomoda tareas pendientes en huecos libres (lunes a sábado, 08:00–18:00) respetando los eventos existentes. */
export async function planWeek(ctx: Ctx, days = 6) {
  const now = parts(), plan: { id: string; title: string; day: string; start: string; end: string; startsAt: string; endsAt: string }[] = [];
  const range = Array.from({ length: days + 1 }, (_, i) => addDays(now.day, i)).filter((d) => weekday(d) !== 0);
  const [events, tasks] = await as(ctx, async (tx) => Promise.all([
    tx`select starts_at, ends_at, all_day, title from nexus.events where ends_at > now() and starts_at < ${toUtc(addDays(now.day, days + 1))}`,
    tx`select * from nexus.tasks where status <> 'hecha' and not exists (select 1 from nexus.events e where e.source = 'plan' and e.external_id = tasks.id::text and e.ends_at > now())`,
  ])) as [Row[], Row[]];
  const busy = events.filter((e) => !e.all_day).map((e) => [Date.parse(e.starts_at), Date.parse(e.ends_at)] as [number, number]);
  const queue = tasks.map((t) => ({ t, s: scoreTask(t, now.day).score })).sort((a, b) => b.s - a.s).slice(0, 20), left: string[] = [];
  const used = new Map<string, number>();
  for (const { t } of queue) {
    const dur = Math.min(180, Math.max(15, t.estimate_min ?? 45)) * 60e3;
    let placed = false;
    for (const day of range) {
      if ((used.get(day) ?? 0) + dur > 5 * 3600e3) continue; // como máximo 5 h planificadas al día
      let at = Math.max(toUtc(day, "08:00").getTime(), day === now.day ? Math.ceil((Date.now() + 10 * 60e3) / 900e3) * 900e3 : 0);
      const end = toUtc(day, "18:00").getTime();
      for (let guard = 0; guard < 200 && at + dur <= end; guard++) {
        const hit = busy.find(([a, b]) => at < b && at + dur > a);
        if (!hit) { placed = true; break; }
        at = Math.ceil((hit[1] + 5 * 60e3) / 900e3) * 900e3;
      }
      if (!placed) continue;
      busy.push([at, at + dur]); used.set(day, (used.get(day) ?? 0) + dur);
      const a = new Date(at), b = new Date(at + dur);
      plan.push({ id: t.id, title: t.title, day, start: fmtTime(a), end: fmtTime(b), startsAt: a.toISOString(), endsAt: b.toISOString() });
      break;
    }
    if (!placed) left.push(t.title);
  }
  return { plan: plan.sort((a, b) => a.startsAt.localeCompare(b.startsAt)), left, range: `${fmtDate(range[0])} al ${fmtDate(range.at(-1))}` };
}
