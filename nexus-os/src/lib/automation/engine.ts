// Ejecutor de flujos: estado persistido paso a paso, reintentos desde el paso fallido y pausas por aprobación.
import { as, notify, sql, type Ctx, type Row } from "../db";
import { AppError } from "../errors";
import { enqueue } from "../jobs";
import { execute } from "../ai/tools";
import { agentBySlug, runAgent } from "../ai/engine";
import { fetchPublic } from "../net";
import { fmtDate, today } from "../time";
import { ROUTINES, type Out } from "./internal";
import { checkGraph, INTERNAL, NODE_INFO, type GNode, type Graph, type Schedule } from "./nodes";
import { nextRun } from "./schedule";

type State = { trigger: unknown; salidas: Record<string, Out>; ultimo: Out | null; cola: string[]; vistos: string[]; externo: boolean };
type Log = { node: string; label: string; status: "ok" | "error" | "espera" | "rechazado"; text: string; at: string; ms?: number };

export const scheduleOf = (g: Graph): Schedule | null => { const t = g.nodes.find((n) => n.type === "disparador"); return t?.data.mode === "horario" ? (t.data.schedule as Schedule) : null; };
export const nextFor = (g: Graph, enabled: boolean) => { const s = enabled ? scheduleOf(g) : null; return s ? nextRun(s) : null; };

function lookup(path: string, s: State): unknown {
  const root: Row = { trigger: s.trigger, ultimo: s.ultimo, pasos: s.salidas, fecha: fmtDate(today()) };
  return path.trim().split(".").reduce<unknown>((v, k) => (v && typeof v === "object" && Object.hasOwn(v, k) ? (v as Row)[k] : undefined), root);
}
export function render(v: unknown, s: State): unknown {
  if (typeof v === "string") {
    const whole = v.match(/^\{\{([^{}]+)\}\}$/);
    if (whole) return lookup(whole[1]!, s) ?? "";
    return v.replace(/\{\{([^{}]+)\}\}/g, (_, p) => { const x = lookup(p, s); return x == null ? "" : typeof x === "object" ? JSON.stringify(x) : String(x); });
  }
  if (Array.isArray(v)) return v.map((x) => render(x, s));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, render(x, s)]));
  return v;
}
export function test(d: Row, s: State) {
  const a = render(d.left ?? "", s), b = render(d.right ?? "", s), A = String(a ?? "").toLowerCase().trim(), B = String(b ?? "").toLowerCase().trim();
  switch (d.op) {
    case "igual": return A === B; case "distinto": return A !== B; case "contiene": return A.includes(B);
    case "mayor": return Number(a) > Number(b); case "menor": return Number(a) < Number(b); case "vacio": return !A; case "no_vacio": return !!A;
    default: throw new AppError("Condición sin operador");
  }
}

class Pause extends Error { constructor(public approvalId: string | null, public text: string, public minutes?: number) { super(text); } }
async function step(ctx: Ctx, n: GNode, s: State, run: Row): Promise<{ out: Out; handle?: "si" | "no" }> {
  const d = n.data;
  switch (n.type) {
    case "condicion": { const ok = test(d, s); return { out: { ...(s.ultimo ?? { texto: "" }) }, handle: ok ? "si" : "no" }; }
    case "interno": { const f = ROUTINES[d.op]; if (!f) throw new AppError("Rutina desconocida"); return { out: await f(ctx) }; }
    case "notificar": { const title = String(render(d.title || "Automatización", s)).slice(0, 200), body = String(render(d.body ?? "{{ultimo.texto}}", s)).slice(0, 4000); await notify(ctx, { title, body, kind: "automatizacion", link: d.link || "/automatizaciones" }); return { out: { texto: body } }; }
    case "accion": {
      const r = await execute(ctx, d.tool, render(d.args ?? {}, s), { runId: run.id, tainted: s.externo, approved: d.authorized === true });
      if (r.status === "error") throw new AppError(r.text);
      if (r.status === "aprobacion") throw new Pause(r.approvalId!, r.text);
      return { out: { texto: r.text } };
    }
    case "agente": {
      const a = await agentBySlug(ctx, d.agent || "nexus");
      if (a.status !== "activo") throw new AppError(`${a.name} está ${a.status}.`);
      const r = await runAgent({ ctx, agent: a, text: String(render(d.prompt, s)), purpose: "agente", rt: { runId: run.id, tainted: s.externo } });
      return { out: { texto: r.text } };
    }
    case "aprobacion": {
      const summary = String(render(d.message || "Continuar con la automatización", s)).slice(0, 500);
      const [a] = await as(ctx, (tx) => tx`insert into nexus.approvals (run_id, tool, args, summary, reason) values (${run.id}, 'continuar', '{}', ${summary}, 'Paso de aprobación de la automatización') returning id`);
      await notify(ctx, { title: "Aprobación pendiente", body: summary, kind: "aprobacion", link: "/aprobaciones" });
      throw new Pause(a!.id, summary);
    }
    case "espera": throw new Pause(null, `Espera de ${d.minutes ?? 5} min`, Math.min(10_080, Math.max(1, Number(d.minutes ?? 5))));
    case "http": {
      if (ctx.demo) throw new AppError("En el espacio de demostración no se envían webhooks.");
      const body = JSON.stringify(render(d.body ?? { texto: "{{ultimo.texto}}" }, s));
      if (d.authorized !== true) {
        const summary = `Enviar datos a ${new URL(d.url).hostname}`;
        const [a] = await as(ctx, (tx) => tx`insert into nexus.approvals (run_id, tool, args, summary, reason) values (${run.id}, 'webhook_salida', ${tx.json({ url: d.url, body })}, ${summary}, 'Acción externa') returning id`);
        await notify(ctx, { title: "Aprobación pendiente", body: summary, kind: "aprobacion", link: "/aprobaciones" });
        throw new Pause(a!.id, summary);
      }
      return { out: { texto: await sendHook(d.url, body) } };
    }
    default: return { out: { texto: "" } };
  }
}
export async function sendHook(url: string, body: string) {
  const r = await fetchPublic(url, { method: "POST", headers: { "content-type": "application/json" }, body });
  if (r.status >= 400) throw new AppError(`El webhook respondió ${r.status}`);
  return `Enviado (${r.status}). ${r.body.toString("utf8").slice(0, 500)}`.trim();
}

/** Crea una ejecución y la encola. */
export async function startRun(ctx: Ctx, automationId: string, trigger: string, payload: unknown = {}, external = false) {
  const [a] = await as(ctx, (tx) => tx`select * from nexus.automations where id = ${automationId}`);
  if (!a) throw new AppError("Automatización no encontrada", 404);
  const g = a.graph as Graph, bad = checkGraph(g);
  if (bad.length) throw new AppError(bad.join(" "));
  const t = g.nodes.find((n) => n.type === "disparador")!;
  const state: State = { trigger: payload, salidas: {}, ultimo: null, cola: g.edges.filter((e) => e.source === t.id).map((e) => e.target), vistos: [t.id], externo: external };
  const [r] = await as(ctx, (tx) => tx`insert into nexus.automation_runs (automation_id, trigger, context) values (${automationId}, ${trigger}, ${tx.json(state as never)}) returning id`);
  await as(ctx, (tx) => tx`update nexus.automations set last_run_at = now(), last_status = 'ejecutando' where id = ${automationId}`);
  await enqueue(ctx, "automatizacion", { runId: r!.id }, { max: 1 });
  return r!.id as string;
}
/** Dispara las automatizaciones suscritas a un evento interno. */
export async function fireEvent(ctx: Ctx, event: string, data: unknown) {
  const xs = await as(ctx, (tx) => tx`select id, graph from nexus.automations where enabled`);
  for (const a of xs) { const t = (a.graph as Graph).nodes.find((n) => n.type === "disparador"); if (t?.data.mode === "evento" && t.data.event === event) await startRun(ctx, a.id, `evento:${event}`, data); }
}

export async function advance(ctx: Ctx, runId: string, resume?: { approved: boolean; text: string; error?: boolean }) {
  const [run] = await as(ctx, (tx) => tx`select r.*, a.graph, a.name, a.max_attempts from nexus.automation_runs r join nexus.automations a on a.id = r.automation_id where r.id = ${runId}`);
  if (!run || ["completada", "error", "cancelada"].includes(run.status)) return;
  const g = run.graph as Graph, s = run.context as State, logs = run.steps as Log[];
  const label = (n: GNode) => n.data.label || (n.type === "interno" ? INTERNAL[n.data.op] : NODE_INFO[n.type].label) || n.type;
  const save = (status: string, x: { pending?: unknown; error?: string | null } = {}) => as(ctx, async (tx) => {
    const end = ["completada", "error", "cancelada"].includes(status);
    await tx`update nexus.automation_runs set status = ${status}, context = ${tx.json(s as never)}, steps = ${tx.json(logs as never)}, pending = ${x.pending ? tx.json(x.pending as never) : null}, error = ${x.error ?? null}, attempt = ${run.attempt}, finished_at = ${end ? new Date() : null} where id = ${runId}`;
    await tx`update nexus.automations set last_status = ${status} where id = ${run.automation_id}`;
  });
  const follow = (id: string, out: Out, handle?: string) => {
    s.salidas[id] = out; s.ultimo = out; s.vistos.push(id);
    for (const e of g.edges) if (e.source === id && (!handle || (e.handle ?? "si") === handle) && !s.vistos.includes(e.target) && !s.cola.includes(e.target)) s.cola.push(e.target);
  };
  if (run.pending) {
    const p = run.pending as { node: string; wait?: boolean }, n = g.nodes.find((x) => x.id === p.node);
    if (!p.wait && !resume) return; // sigue esperando la decisión
    if (!n) { await save("error", { error: "El paso pendiente ya no existe en el flujo." }); return; }
    if (resume && !resume.approved) { logs.push({ node: n.id, label: label(n), status: "rechazado", text: "Rechazado por ti", at: new Date().toISOString() }); await save("cancelada"); return; }
    if (resume?.error) { logs.push({ node: n.id, label: label(n), status: "error", text: resume.text, at: new Date().toISOString() }); await save("error", { error: resume.text }); return; }
    logs.push({ node: n.id, label: label(n), status: "ok", text: resume?.text ?? "Espera cumplida", at: new Date().toISOString() });
    follow(n.id, resume && n.type !== "aprobacion" ? { texto: resume.text } : s.ultimo ?? { texto: "" });
  }
  while (s.cola.length) {
    if (logs.length > 100) { await save("error", { error: "El flujo superó 100 pasos." }); return; }
    const [now] = await as(ctx, (tx) => tx`select status from nexus.automation_runs where id = ${runId}`);
    if (now?.status === "cancelada") return;
    const id = s.cola[0]!, n = g.nodes.find((x) => x.id === id), t0 = Date.now();
    if (!n || s.vistos.includes(id)) { s.cola.shift(); continue; }
    try {
      const r = await step(ctx, n, s, run);
      logs.push({ node: id, label: label(n), status: "ok", text: r.handle ? (r.handle === "si" ? "Se cumple" : "No se cumple") : r.out.texto.slice(0, 2000), at: new Date().toISOString(), ms: Date.now() - t0 });
      s.cola.shift(); follow(id, r.out, r.handle); run.attempt = 1;
      await save("ejecutando");
    } catch (e) {
      if (e instanceof Pause) {
        s.cola.shift(); logs.push({ node: id, label: label(n), status: "espera", text: e.text, at: new Date().toISOString() });
        await save(e.approvalId ? "esperando_aprobacion" : "ejecutando", { pending: { node: id, approvalId: e.approvalId, wait: !e.approvalId } });
        if (e.minutes) await enqueue(ctx, "automatizacion", { runId }, { runAt: new Date(Date.now() + e.minutes * 60e3), max: 1 });
        return;
      }
      if (!(e instanceof AppError)) console.error("[automatización]", run.name, e);
      const msg = e instanceof AppError ? e.message : "Error interno del paso", again = run.attempt < run.max_attempts;
      logs.push({ node: id, label: label(n), status: "error", text: `${msg}${again ? ` · reintento ${run.attempt} de ${run.max_attempts - 1}` : ""}`, at: new Date().toISOString(), ms: Date.now() - t0 });
      if (again) { const wait = 30e3 * 4 ** (run.attempt - 1); run.attempt++; await save("ejecutando", { error: msg }); await enqueue(ctx, "automatizacion", { runId }, { runAt: new Date(Date.now() + wait), max: 1 }); return; }
      await save("error", { error: msg });
      await notify(ctx, { title: `Falló «${run.name}»`, body: msg, kind: "error", link: "/automatizaciones" });
      return;
    }
  }
  await save("completada");
}

/** Programa lo vencido. El cambio condicional de next_run_at evita dobles ejecuciones entre procesos. */
export async function scheduleDue() {
  const due = await sql`select id, user_id, graph from nexus.automations where enabled and next_run_at <= now() limit 50`;
  for (const a of due) {
    const [won] = await sql`update nexus.automations set next_run_at = ${nextFor(a.graph as Graph, true)} where id = ${a.id} and next_run_at <= now() returning id`;
    if (won) await startRun({ userId: a.user_id, demo: false, actor: "horario" }, a.id, "horario").catch((e) => console.error("[horario]", e));
  }
}
