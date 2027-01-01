import type { Stats } from "./xp";
export const DEFAULT_XP: Record<string, { label: string; points: number }> = {
  tarea: { label: "Tarea completada (× prioridad)", points: 5 }, habito: { label: "Hábito cumplido", points: 5 }, enfoque: { label: "Sesión de enfoque", points: 8 },
  entrenamiento: { label: "Entrenamiento", points: 15 }, diario: { label: "Entrada de diario", points: 5 }, aprendizaje: { label: "Aprendizaje terminado", points: 40 }, objetivo: { label: "Objetivo logrado", points: 100 },
};
const TITLES = ["Iniciando sistemas", "En órbita", "Operador", "Navegante", "Estratega", "Arquitecto", "Comandante", "Singularidad"];
export function levelOf(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const from = 50 * (level - 1) ** 2, to = 50 * level ** 2;
  return { level, from, to, pct: Math.round(((xp - from) / (to - from)) * 100), title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))]! };
}
export const ACHIEVEMENTS: { code: string; name: string; detail: string; goal: number; value: (s: Stats) => number }[] = [
  { code: "primer_paso", name: "Primer paso", detail: "Completa tu primera tarea", goal: 1, value: (s) => s.tareas },
  { code: "cincuenta", name: "Medio centenar", detail: "Completa 50 tareas", goal: 50, value: (s) => s.tareas },
  { code: "constancia", name: "Constancia", detail: "Mantén 7 días de racha", goal: 7, value: (s) => s.racha },
  { code: "inquebrantable", name: "Inquebrantable", detail: "Mantén 30 días de racha", goal: 30, value: (s) => s.racha },
  { code: "foco", name: "Foco profundo", detail: "Acumula 10 horas de enfoque", goal: 600, value: (s) => s.enfoque },
  { code: "habito21", name: "Hecho costumbre", detail: "Cumple hábitos 21 veces", goal: 21, value: (s) => s.habitos },
  { code: "meta", name: "Cumplidor", detail: "Logra un objetivo", goal: 1, value: (s) => s.objetivos },
  { code: "movimiento", name: "En movimiento", detail: "Registra 10 entrenamientos", goal: 10, value: (s) => s.entrenos },
  { code: "cronista", name: "Cronista", detail: "Escribe 10 entradas de diario", goal: 10, value: (s) => s.diario },
  { code: "contador", name: "Cuentas claras", detail: "Registra 30 movimientos", goal: 30, value: (s) => s.movimientos },
  { code: "venta", name: "Trato hecho", detail: "Gana tu primera oportunidad", goal: 1, value: (s) => s.ventas },
];
