import type { Graph, GNode, Schedule } from "./nodes";
const chain = (schedule: Schedule, ...steps: Pick<GNode, "type" | "data">[]): Graph => {
  const nodes: GNode[] = [{ id: "inicio", type: "disparador", x: 40, y: 160, data: { mode: "horario", schedule } }, ...steps.map((s, i) => ({ id: `paso${i + 1}`, x: 320 + i * 280, y: 160, ...s }))];
  return { nodes, edges: nodes.slice(1).map((n, i) => ({ id: `c${i}`, source: nodes[i]!.id, target: n.id, ...(nodes[i]!.type === "condicion" ? { handle: "si" as const } : {}) })) };
};
const run = (op: string): Pick<GNode, "type" | "data"> => ({ type: "interno", data: { op } });
const tell = (title: string, link: string): Pick<GNode, "type" | "data"> => ({ type: "notificar", data: { title, body: "{{ultimo.texto}}", link } });
const some: Pick<GNode, "type" | "data"> = { type: "condicion", data: { label: "¿Hay algo que avisar?", left: "{{ultimo.cantidad}}", op: "mayor", right: "0" } };
const WEEK = [1, 2, 3, 4, 5];
export const DEFAULT_AUTOMATIONS: { slug: string; name: string; description: string; enabled: boolean; graph: Graph }[] = [
  { slug: "resumen_diario", name: "Resumen de la mañana", description: "Agenda, prioridades y pagos del día antes de empezar.", enabled: true, graph: chain({ freq: "diario", time: "06:30" }, { type: "accion", data: { tool: "resumen_dia", args: {} } }, tell("Tu día de hoy", "/")) },
  { slug: "recordatorio_pagos", name: "Recordatorio de pagos", description: "Avisa de pagos vencidos o a tres días de vencer.", enabled: true, graph: chain({ freq: "diario", time: "08:00" }, run("pagos_proximos"), some, tell("Pagos por atender", "/finanzas?t=pagos")) },
  { slug: "resumen_financiero", name: "Resumen financiero semanal", description: "Saldo, ingresos, gastos y próximos pagos cada lunes.", enabled: true, graph: chain({ freq: "semanal", days: [1], time: "07:15" }, { type: "accion", data: { tool: "resumen_financiero", args: {} } }, tell("Tu semana financiera", "/finanzas")) },
  { slug: "clasificar_correos", name: "Clasificación de correos", description: "Sincroniza Gmail y etiqueta lo nuevo. Actívala cuando conectes Gmail.", enabled: false, graph: chain({ freq: "horas", every: 1 }, run("sincronizar_correos"), run("clasificar_correos")) },
  { slug: "seguimiento_prospectos", name: "Seguimiento de prospectos", description: "Programa contacto con quienes llevan siete días sin noticias.", enabled: true, graph: chain({ freq: "semanal", days: WEEK, time: "09:10" }, run("seguimiento_prospectos"), some, tell("Prospectos por retomar", "/agency?t=seguimientos")) },
  { slug: "planificar_dia", name: "Planificación automática del día", description: "Acomoda tus tareas en los huecos libres del calendario.", enabled: true, graph: chain({ freq: "semanal", days: [...WEEK, 6], time: "06:45" }, run("planificar_dia"), some, tell("Tu plan de hoy", "/calendario")) },
  { slug: "reporte_nocturno", name: "Reporte nocturno", description: "Cierre del día con tu productividad, sin regaños.", enabled: true, graph: chain({ freq: "diario", time: "21:00" }, run("reporte_productividad"), tell("Cierre del día", "/progreso")) },
  { slug: "respaldo", name: "Respaldo periódico", description: "Copia cifrada de todos tus datos cada madrugada.", enabled: true, graph: chain({ freq: "diario", time: "02:20" }, run("respaldo")) },
];
