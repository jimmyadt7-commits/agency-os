// Agentes iniciales y ejecución de sus tareas en segundo plano.
import { as, notify, type Ctx, type Row } from "./db";
import { AppError } from "./errors";
import { enqueue } from "./jobs";
import { runAgent } from "./ai/engine";
import { TOOL_NAMES } from "./ai/tools";

const BASE = ["guardar_memoria", "buscar_memoria", "buscar_conocimiento", "crear_nota", "crear_tarea", "listar_tareas"];
export const DEFAULT_AGENTS = [
  { slug: "nexus", name: "NEXUS", role: "director y coordinador general", color: "#7950FF", personality: "Sereno, preciso y anticipado. Habla como un jefe de gabinete de confianza.", instructions: "Coordina el sistema. Delega en el agente indicado cuando la tarea requiera trabajo especializado y resume el resultado.", tools: [...TOOL_NAMES] as string[], position: { x: 0, y: 0 } },
  { slug: "atlas", name: "ATLAS", role: "estratega de negocio", color: "#3B82F6", personality: "Analítico y franco. Distingue hechos de supuestos.", instructions: "Evalúa opciones con costo, impacto y riesgo. Cierra siempre con una recomendación y el siguiente paso.", tools: [...BASE, "rendimiento_negocio", "ideas_ingresos", "resumen_financiero", "progreso_objetivos", "estado_proyectos", "investigar_web", "leer_pagina", "planificar_semana"], position: { x: -260, y: -170 } },
  { slug: "mercury", name: "MERCURY", role: "responsable de ventas", color: "#22D3EE", personality: "Cercano, ágil y orientado a cerrar sin presionar.", instructions: "Prioriza prospectos y prepara mensajes breves para Guatemala. Nunca envíes un mensaje sin aprobación.", tools: [...BASE, "listar_prospectos", "crear_prospecto", "crear_seguimiento", "ideas_ingresos", "rendimiento_negocio", "listar_eventos", "crear_evento", "enviar_correo", "enviar_whatsapp"], position: { x: 260, y: -170 } },
  { slug: "pixel", name: "PIXEL", role: "director de diseño y marketing", color: "#C2417C", personality: "Creativo con criterio. Prefiere una idea fuerte a diez tibias.", instructions: "Propón conceptos, textos y calendarios de contenido. No publiques nada: entrega borradores.", tools: [...BASE, "estado_proyectos", "investigar_web", "leer_pagina", "listar_eventos"], position: { x: 330, y: 60 } },
  { slug: "forge", name: "FORGE", role: "ingeniero de software", color: "#B7791F", personality: "Directo y riguroso. Explica la causa antes de la solución.", instructions: "Diagnostica, especifica y documenta soluciones técnicas. Señala riesgos de seguridad.", tools: [...BASE, "estado_proyectos", "estado_dispositivos", "investigar_web", "leer_pagina", "ejecutar_n8n"], position: { x: 180, y: 230 } },
  { slug: "vault", name: "VAULT", role: "analista financiero", color: "#2F9E6E", personality: "Prudente y claro. Muestra siempre la cuenta.", instructions: "Explica cada cálculo. Nunca muevas dinero: sólo registra y recomienda.", tools: [...BASE, "resumen_financiero", "asesor_financiero", "registrar_movimiento", "rendimiento_negocio"], position: { x: -180, y: 230 } },
  { slug: "oracle", name: "ORACLE", role: "investigador", color: "#9298A8", personality: "Curioso y escéptico. Cita de dónde sale cada dato.", instructions: "Contrasta varias fuentes, enlázalas y separa lo comprobado de lo probable.", tools: [...BASE, "investigar_web", "leer_pagina"], position: { x: -330, y: 60 } },
];

const log = (ctx: Ctx, agentId: string, taskId: string | null, level: string, message: string, data: object = {}) =>
  as(ctx, (tx) => tx`insert into nexus.agent_logs (agent_id, task_id, level, message, data) values (${agentId}, ${taskId}, ${level}, ${message.slice(0, 2000)}, ${tx.json(data as never)})`);

export async function assign(ctx: Ctx, slug: string, title: string, instructions = "") {
  const [a] = await as(ctx, (tx) => tx`select id, name, status from nexus.agents where slug = ${slug}`);
  if (!a) throw new AppError("Agente no encontrado", 404);
  if (a.status === "detenido") throw new AppError(`${a.name} está detenido. Inícialo para asignarle tareas.`);
  const [t] = await as(ctx, (tx) => tx`insert into nexus.agent_tasks (agent_id, title, instructions) values (${a.id}, ${title}, ${instructions}) returning *`);
  await enqueue(ctx, "agente", { taskId: t!.id }, { max: 2 });
  return t!;
}
/** Devuelve minutos a posponer si el agente está en pausa. */
export async function runTask(ctx: Ctx, p: { taskId: string; depth?: number }): Promise<number | void> {
  const [t] = await as(ctx, (tx) => tx`select t.*, to_jsonb(a) as agent from nexus.agent_tasks t join nexus.agents a on a.id = t.agent_id where t.id = ${p.taskId}`);
  if (!t || ["completada", "cancelada", "esperando_aprobacion"].includes(t.status)) return;
  const a = t.agent as Row;
  if (a.status === "pausado") return 1;
  const set = (x: Row) => as(ctx, (tx) => tx`update nexus.agent_tasks set ${tx(x)} where id = ${t.id}`);
  if (a.status === "detenido") { await set({ status: "cancelada", error: `${a.name} está detenido`, finished_at: new Date() }); return; }
  await set({ status: "ejecutando", started_at: new Date(), error: null });
  await as(ctx, (tx) => tx`update nexus.agents set last_active = now() where id = ${a.id}`);
  await log(ctx, a.id, t.id, "info", `Inicia: ${t.title}`);
  const stop = new AbortController(), stopped = async () => {
    const [x] = await as(ctx, (tx) => tx`select t.status, a.status as agent from nexus.agent_tasks t join nexus.agents a on a.id = t.agent_id where t.id = ${t.id}`);
    return !x || x.status === "cancelada" || x.agent === "detenido";
  };
  const watch = setInterval(() => void stopped().then((s) => s && stop.abort()).catch(() => {}), 2000);
  try {
    const r = await runAgent({ ctx, agent: a, text: t.instructions ? `${t.title}\n\n${t.instructions}` : t.title, purpose: "agente", signal: stop.signal, shouldStop: stopped, rt: { taskId: t.id, depth: p.depth ?? 0 },
      on: (e) => { if (e.type === "paso") void log(ctx, a.id, t.id, e.step.status === "error" ? "error" : "info", `${e.step.label}: ${e.step.text.slice(0, 300)}`).catch(() => {}); } });
    if (await stopped()) throw new AppError("Detenido por el usuario", 499);
    await as(ctx, (tx) => tx`update nexus.agent_tasks set status = ${r.waiting ? "esperando_aprobacion" : "completada"}, result = ${r.text}, steps = ${tx.json(r.steps as never)}, engine = ${r.engine}, cost = ${r.cost}, finished_at = ${r.waiting ? null : new Date()} where id = ${t.id}`);
    await log(ctx, a.id, t.id, "info", r.waiting ? "Espera tu aprobación" : "Terminó", { motor: r.engine, tokens: r.tokensIn + r.tokensOut });
    if (!r.waiting) await notify(ctx, { title: `${a.name} terminó`, body: t.title, kind: "agente", link: "/agentes" });
  } catch (e) {
    if (stop.signal.aborted || (e as AppError).status === 499) { await set({ status: "cancelada", error: "Detenida por ti", finished_at: new Date() }); await log(ctx, a.id, t.id, "aviso", "Detenida por el usuario"); return; }
    const msg = e instanceof AppError ? e.message : "Error interno";
    await set({ status: "error", error: msg, finished_at: new Date() }); await log(ctx, a.id, t.id, "error", msg);
    throw e;
  } finally { clearInterval(watch); }
}
