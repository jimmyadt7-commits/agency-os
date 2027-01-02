export type Currency = "GTQ" | "USD";
const f = (min: number) => new Intl.NumberFormat("es-GT", { minimumFractionDigits: min, maximumFractionDigits: 2 });
export const money = (n: number | null | undefined, c: string = "GTQ") => {
  const v = Number(n ?? 0);
  return `${v < 0 ? "-" : ""}${c === "USD" ? "US$" : "Q"}${f(Number.isInteger(v) ? 0 : 2).format(Math.abs(v))}`;
};
export const compact = (n: number) => {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  return a >= 1e6 ? `${s}${(a / 1e6).toFixed(1)}M` : a >= 1e4 ? `${s}${(a / 1e3).toFixed(0)}K` : `${s}${f(0).format(Math.round(a))}`;
};
export const num = (n: number | null | undefined) => f(0).format(Number(n ?? 0));
/** Equivalente mensual de un cobro periódico. */
export const monthly = (amount: number, cycle: string) => (cycle === "semanal" ? (amount * 52) / 12 : cycle === "anual" ? amount / 12 : amount);
/** «1 tarea», «3 tareas». */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
