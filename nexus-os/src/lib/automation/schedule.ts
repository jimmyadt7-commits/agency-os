import { addDays, addMonths, monthEnd, parts, toUtc, weekday } from "../time";
import type { Schedule } from "./nodes";
/** Siguiente ejecución estrictamente posterior a `from`, en hora de Guatemala. */
export function nextRun(s: Schedule, from = new Date()): Date | null {
  if (s.freq === "horas") { const ms = Math.min(168, Math.max(1, s.every ?? 1)) * 3600e3; return new Date(Math.floor(from.getTime() / 3600e3) * 3600e3 + ms); }
  const time = s.time ?? "08:00", day = parts(from).day;
  if (s.freq === "mensual") {
    for (let i = 0; i < 3; i++) {
      const m = addMonths(`${day.slice(0, 7)}-01`, i), d = Math.min(Math.max(1, s.monthDay ?? 1), Number(monthEnd(m).slice(8))), at = toUtc(`${m.slice(0, 7)}-${String(d).padStart(2, "0")}`, time);
      if (at > from) return at;
    }
    return null;
  }
  for (let i = 0; i < 9; i++) { const d = addDays(day, i), at = toUtc(d, time); if (at > from && (s.freq === "diario" || s.days?.includes(weekday(d)))) return at; }
  return null;
}
