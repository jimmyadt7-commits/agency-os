// Catálogo de nodos compartido por el editor visual y el ejecutor.
export type NodeKind = "disparador" | "condicion" | "accion" | "interno" | "agente" | "notificar" | "aprobacion" | "espera" | "http";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type GNode = { id: string; type: NodeKind; x: number; y: number; data: Record<string, any> };
export type GEdge = { id: string; source: string; target: string; handle?: "si" | "no" };
export type Graph = { nodes: GNode[]; edges: GEdge[] };
export type Schedule = { freq: "horas" | "diario" | "semanal" | "mensual"; time?: string; days?: number[]; monthDay?: number; every?: number };
export const NODE_INFO: Record<NodeKind, { label: string; detail: string }> = {
  disparador: { label: "Disparador", detail: "Cuándo empieza" }, condicion: { label: "Condición", detail: "Sí o no" }, accion: { label: "Herramienta", detail: "Usa una herramienta de NEXUS" },
  interno: { label: "Rutina de NEXUS", detail: "Proceso incorporado" }, agente: { label: "Agente", detail: "Delega a un agente" }, notificar: { label: "Notificar", detail: "Aviso dentro de NEXUS" },
  aprobacion: { label: "Aprobación", detail: "Espera tu decisión" }, espera: { label: "Espera", detail: "Pausa unos minutos" }, http: { label: "Webhook de salida", detail: "Envía datos a otra URL" },
};
export const INTERNAL: Record<string, string> = {
  pagos_proximos: "Pagos próximos y vencidos", seguimiento_prospectos: "Programar seguimiento de prospectos", planificar_dia: "Planificar el día en el calendario", reporte_productividad: "Reporte de productividad",
  sincronizar_correos: "Sincronizar correos", clasificar_correos: "Clasificar correos", sincronizar_calendario: "Sincronizar calendario", respaldo: "Crear respaldo cifrado",
};
export const EVENTS: Record<string, string> = { "prospecto.nuevo": "Se agrega un prospecto", "oportunidad.ganada": "Se gana una oportunidad" };
export const OPS: Record<string, string> = { igual: "es igual a", distinto: "es distinto de", contiene: "contiene", mayor: "es mayor que", menor: "es menor que", vacio: "está vacío", no_vacio: "no está vacío" };
const DAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
export function describeTrigger(d: GNode["data"]) {
  if (d.mode === "webhook") return "Al recibir un webhook";
  if (d.mode === "evento") return EVENTS[d.event] ?? "Evento";
  if (d.mode !== "horario") return "Manual";
  const s = (d.schedule ?? {}) as Schedule;
  if (s.freq === "horas") return `Cada ${s.every ?? 1} h`;
  if (s.freq === "semanal") return `${(s.days ?? []).map((x) => DAYS[x]).join(", ")} a las ${s.time}`;
  if (s.freq === "mensual") return `Día ${s.monthDay} a las ${s.time}`;
  return `Todos los días a las ${s.time}`;
}
/** Errores que impiden activar el flujo. */
export function checkGraph(g: Graph): string[] {
  const out: string[] = [], ids = new Set(g.nodes.map((n) => n.id)), tr = g.nodes.filter((n) => n.type === "disparador");
  if (tr.length !== 1) out.push("El flujo necesita exactamente un disparador.");
  if (g.edges.some((e) => !ids.has(e.source) || !ids.has(e.target))) out.push("Hay conexiones sin destino.");
  if (tr[0] && !g.edges.some((e) => e.source === tr[0]!.id)) out.push("Conecta el disparador con un paso.");
  for (const n of g.nodes) {
    if (n.type === "accion" && !n.data.tool) out.push("Elige la herramienta del paso.");
    if (n.type === "agente" && !n.data.prompt) out.push("Escribe la instrucción para el agente.");
    if (n.type === "http" && !/^https:\/\//.test(n.data.url ?? "")) out.push("El webhook de salida necesita una URL https.");
    if (n.type === "interno" && !INTERNAL[n.data.op]) out.push("Elige la rutina de NEXUS.");
    if (n.type === "disparador" && n.data.mode === "horario") { const s = n.data.schedule as Schedule | undefined; if (!s || (s.freq !== "horas" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time ?? "")) || (s.freq === "semanal" && !s.days?.length)) out.push("Completa el horario del disparador."); }
  }
  const seen = new Set<string>(), stack = new Set<string>();
  const loop = (id: string): boolean => { if (stack.has(id)) return true; if (seen.has(id)) return false; seen.add(id); stack.add(id); const r = g.edges.filter((e) => e.source === id).some((e) => loop(e.target)); stack.delete(id); return r; };
  if (g.nodes.some((n) => loop(n.id))) out.push("El flujo no puede formar un ciclo.");
  return [...new Set(out)];
}
