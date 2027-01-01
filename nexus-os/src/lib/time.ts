// Fechas siempre en America/Guatemala, mostradas DD/MM/AAAA. Un "día" es una cadena AAAA-MM-DD local.
export const TZ = "America/Guatemala";
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const partsFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

export function parts(d: Date | string = new Date()) {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, h: +p.hour!, m: +p.minute!, s: +p.second! };
}
export const today = () => parts().day;
/** Instante UTC que corresponde a una hora local de Guatemala. */
export function toUtc(day: string, time = "00:00"): Date {
  const guess = new Date(`${day}T${time}:00Z`);
  const p = parts(guess);
  const seen = new Date(`${p.day}T${p.time}:00Z`);
  return new Date(guess.getTime() * 2 - seen.getTime());
}
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
export const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
export const diffDays = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 864e5);
export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
export const monthEnd = (day: string) => addDays(addMonths(monthStart(day), 1), -1);
/** Lunes de la semana del día dado. */
export const weekStart = (day: string) => addDays(day, -((weekday(day) + 6) % 7));
const asDay = (v: Date | string) => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : parts(v).day);
export const fmtDate = (v?: Date | string | null) => (v ? asDay(v).split("-").reverse().join("/") : "");
export const fmtTime = (v?: Date | string | null) => (v ? parts(v).time : "");
export const fmtDateTime = (v?: Date | string | null) => (v ? `${fmtDate(v)} ${fmtTime(v)}` : "");
export const dayName = (day: string) => DIAS[weekday(day)]!;
export const monthName = (day: string) => MESES[+day.slice(5, 7) - 1]!;
export const longDate = (day: string) => `${dayName(day)} ${+day.slice(8)} de ${monthName(day)}`;
export function relDay(day: string, base = today()) {
  const n = diffDays(day, base);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  if (n > 1 && n < 7) return dayName(day);
  return n < 0 ? `hace ${-n} días` : fmtDate(day);
}
export function ago(v: Date | string) {
  const s = Math.max(0, (Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return fmtDate(v);
}
export const greeting = (h = parts().h) => (h < 5 ? "Buenas noches" : h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches");
