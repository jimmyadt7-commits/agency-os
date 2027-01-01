// Cálculo financiero puro y comprobable. Todo en GTQ; USD se convierte con el tipo de cambio configurado.
import { addMonths, diffDays, fmtDate, monthEnd, monthStart } from "../time";
import { money, monthly } from "../money";
import type { Row } from "../db";

export type FinanceData = { accounts: Row[]; transactions: Row[]; categories: Row[]; debts: Row[]; budgets: Row[]; subscriptions: Row[]; recurring: Row[]; savings: Row[]; assets: Row[]; invoices: Row[] };
export type Payment = { id: string; kind: "deuda" | "suscripción" | "cobro" | "factura"; name: string; amount: number; day: string; direction: "pagar" | "cobrar"; days: number; /** Monto y moneda originales, sin convertir. */ orig: number; currency: string };
export type Insight = { tone: "good" | "warn" | "bad" | "violet"; title: string; detail: string; calc: string };
const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function summarize(d: FinanceData, now: string, usd: number, scope?: string) {
  const gtq = (n: number, c?: string) => Number(n || 0) * (c === "USD" ? usd : 1);
  const inScope = <T extends Row>(xs: T[]) => (scope ? xs.filter((x) => x.scope === scope) : xs);
  const tx = inScope(d.transactions), cat = new Map(d.categories.map((c) => [c.id, c.name as string]));
  const sum = (xs: Row[], kind: string) => r2(xs.filter((t) => t.kind === kind).reduce((s, t) => s + t.amount_gtq, 0));

  // Saldos
  const flow = new Map<string, number>();
  const bump = (id: string | null, n: number) => flow.set(id ?? "", (flow.get(id ?? "") ?? 0) + n);
  for (const t of d.transactions) {
    if (t.kind === "ingreso") bump(t.account_id, t.amount_gtq);
    if (t.kind === "gasto") bump(t.account_id, -t.amount_gtq);
    if (t.kind === "transferencia") { bump(t.account_id, -t.amount_gtq); bump(t.to_account_id, t.amount_gtq); }
  }
  const accounts = inScope(d.accounts).filter((a) => !a.archived).map((a) => {
    const balanceGtq = r2(gtq(a.opening_balance, a.currency) + (flow.get(a.id) ?? 0));
    return { id: a.id as string, name: a.name as string, kind: a.kind as string, scope: a.scope as string, currency: a.currency as string, balanceGtq, balance: r2(a.currency === "USD" ? balanceGtq / usd : balanceGtq) };
  });
  const loose = tx.filter((t) => !t.account_id && t.kind !== "transferencia");
  const unassigned = r2(sum(loose, "ingreso") - sum(loose, "gasto"));
  const available = r2(accounts.reduce((s, a) => s + a.balanceGtq, 0) + unassigned);

  // Serie mensual
  const start = monthStart(now);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(start, i - 5)).map((m) => {
    const xs = tx.filter((t) => t.day >= m && t.day <= monthEnd(m));
    const income = sum(xs, "ingreso"), expense = sum(xs, "gasto");
    return { month: m, income, expense, net: r2(income - expense), n: xs.length };
  });
  const month = months[5]!, prev = months[4]!;

  // Categorías del mes
  const cur = tx.filter((t) => t.kind === "gasto" && t.day >= start && t.day <= monthEnd(start));
  const byCat = new Map<string, number>();
  for (const t of cur) byCat.set(t.category_id ?? "", (byCat.get(t.category_id ?? "") ?? 0) + t.amount_gtq);
  const categories = [...byCat].map(([id, total]) => ({ id, name: cat.get(id) ?? "Sin categoría", total: r2(total), pct: pct(total, month.expense) })).sort((a, b) => b.total - a.total);
  const budgets = inScope(d.budgets).map((b) => {
    const used = r2(cur.filter((t) => t.category_id === b.category_id && t.scope === b.scope).reduce((s, t) => s + t.amount_gtq, 0));
    return { id: b.id as string, name: cat.get(b.category_id) ?? "—", limit: b.amount as number, used, left: r2(b.amount - used), pct: pct(used, b.amount), scope: b.scope as string };
  }).sort((a, b) => b.pct - a.pct);

  // Deudas, cobros, patrimonio
  const debts = inScope(d.debts).filter((x) => x.status === "activa");
  const owed = r2(debts.filter((x) => x.kind !== "por_cobrar").reduce((s, x) => s + gtq(x.balance, x.currency), 0));
  const receivable = r2(debts.filter((x) => x.kind === "por_cobrar").reduce((s, x) => s + gtq(x.balance, x.currency), 0));
  const assets = r2(inScope(d.assets).reduce((s, x) => s + gtq(x.value, x.currency), 0));
  const netWorth = r2(available + assets + receivable - owed);

  // Compromisos mensuales y calendario de pagos
  const subs = inScope(d.subscriptions).filter((s) => s.active);
  const subsMonthly = r2(subs.reduce((s, x) => s + monthly(gtq(x.amount, x.currency), x.cycle), 0));
  const installments = r2(debts.filter((x) => x.kind !== "por_cobrar").reduce((s, x) => s + gtq(Math.min(x.installment ?? 0, x.balance), x.currency), 0));
  const rec = scope === "personal" ? [] : d.recurring.filter((r) => r.active);
  const mrr = r2(rec.reduce((s, x) => s + monthly(gtq(x.amount, x.currency), x.cycle), 0));
  const pay = (id: string, kind: Payment["kind"], name: string, orig: number, currency: string, day: string | null, direction: Payment["direction"]): Payment[] =>
    day && orig > 0 ? [{ id, kind, name, amount: r2(gtq(orig, currency)), day, direction, days: diffDays(day, now), orig: r2(orig), currency }] : [];
  const payments: Payment[] = [
    ...debts.flatMap((x) => pay(x.id, "deuda", x.name, Math.min(x.installment || x.balance, x.balance), x.currency, x.next_due, x.kind === "por_cobrar" ? "cobrar" : "pagar")),
    ...subs.flatMap((x) => pay(x.id, "suscripción", x.name, x.amount, x.currency, x.next_charge, "pagar")),
    ...rec.flatMap((x) => pay(x.id, "cobro", x.name, x.amount, x.currency, x.next_charge, "cobrar")),
    ...(scope === "personal" ? [] : d.invoices).flatMap((x) => pay(x.id, "factura", `${x.number} ${x.title}`, x.total - (x.advance_paid ? x.advance : 0), x.currency, x.due_on, "cobrar")),
  ].sort((a, b) => a.day.localeCompare(b.day));

  // Proyección: promedio de los últimos meses completos con datos
  const full = months.slice(0, 5).filter((m) => m.n > 0).slice(-3);
  const avg = (k: "income" | "expense") => (full.length ? r2(full.reduce((s, m) => s + m[k], 0) / full.length) : 0);
  const avgIncome = avg("income"), avgExpense = avg("expense");
  const projection = full.length ? Array.from({ length: 6 }, (_, i) => ({ month: addMonths(start, i + 1), balance: r2(available + (avgIncome - avgExpense) * (i + 1)) })) : [];
  const method = full.length
    ? `Promedio de ${full.length === 1 ? "un mes completo" : `${full.length} meses completos`} con datos: ingresos ${money(avgIncome)} − gastos ${money(avgExpense)} = ${money(avgIncome - avgExpense)} al mes, sumado al saldo disponible de ${money(available)}.`
    : "Hace falta al menos un mes completo con movimientos para proyectar.";

  return { now, scope: scope ?? "todo", usd, available, unassigned, accounts, month, prev, months, categories, budgets, owed, receivable, assets, netWorth, subsMonthly, installments, mrr, payments, projection, method, avgIncome, avgExpense, monthsUsed: full.length,
    savings: d.savings.map((s) => ({ id: s.id as string, name: s.name as string, target: s.target as number, saved: s.saved as number, currency: s.currency as string, due_on: s.due_on as string | null, pct: pct(s.saved, s.target),
      perMonth: s.due_on && s.due_on > now ? r2(Math.max(0, s.target - s.saved) / Math.max(1, Math.ceil(diffDays(s.due_on, now) / 30.4))) : null })), debts };
}
type Base = ReturnType<typeof summarize>;
export type Finance = Base & { insights: Insight[] };
export function compute(...a: Parameters<typeof summarize>): Finance {
  const base = summarize(...a);
  return { ...base, insights: advise(base) };
}

/** Recomendaciones deterministas: cada una muestra la cuenta que la sustenta. */
function advise(f: Base): Insight[] {
  const out: Insight[] = [], m = f.month, M = money;
  if (!m.n && !f.monthsUsed) return out;
  const late = f.payments.filter((p) => p.days < 0 && p.direction === "pagar");
  if (late.length) out.push({ tone: "bad", title: late.length === 1 ? "Un pago vencido" : `${late.length} pagos vencidos`, detail: `Atiende primero ${late[0]!.name}, vencido el ${fmtDate(late[0]!.day)}.`, calc: late.map((p) => `${p.name} ${M(p.amount)}`).join(" + ") + ` = ${M(late.reduce((s, p) => s + p.amount, 0))}` });
  const soon = f.payments.filter((p) => p.direction === "pagar" && p.days >= 0 && p.days <= 15), due = soon.reduce((s, p) => s + p.amount, 0);
  if (due > 0 && due > f.available) out.push({ tone: "bad", title: "Tu saldo no cubre los próximos 15 días", detail: "Prioriza los pagos con interés o mora y adelanta algún cobro pendiente.", calc: `Por pagar ${M(due)} − disponible ${M(f.available)} = faltan ${M(due - f.available)}` });
  if (m.income > 0) {
    const rate = Math.round(((m.income - m.expense) / m.income) * 100);
    out.push(rate < 0 ? { tone: "bad", title: "Este mes gastas más de lo que ingresa", detail: `Recorta ${M(m.expense - m.income)} para quedar en equilibrio.`, calc: `(${M(m.income)} − ${M(m.expense)}) ÷ ${M(m.income)} = ${rate}%` }
      : { tone: rate >= 20 ? "good" : "warn", title: `Tasa de ahorro del mes: ${rate}%`, detail: rate >= 20 ? "Estás por encima del 20% de referencia." : "La referencia habitual es ahorrar al menos 20% del ingreso.", calc: `(${M(m.income)} − ${M(m.expense)}) ÷ ${M(m.income)} = ${rate}%` });
  }
  const income = f.avgIncome || m.income;
  if (f.installments > 0 && income > 0) {
    const load = Math.round((f.installments / income) * 100);
    if (load > 30) out.push({ tone: load > 40 ? "bad" : "warn", title: `Tus cuotas consumen ${load}% del ingreso`, detail: "Por encima de 30–40% conviene no tomar deuda nueva y abonar primero a la de mayor interés.", calc: `Cuotas ${M(f.installments)} ÷ ingreso ${M(income)} = ${load}%` });
  }
  const priciest = f.debts.filter((d) => d.kind !== "por_cobrar" && d.interest_rate > 0).sort((a, b) => b.interest_rate - a.interest_rate)[0];
  if (priciest) out.push({ tone: "violet", title: `Abona extra a ${priciest.name}`, detail: "Es tu deuda con mayor interés: cada quetzal extra ahí es el que más ahorra.", calc: `${M(priciest.balance, priciest.currency)} × ${priciest.interest_rate}% ÷ 12 ≈ ${M(Math.round((priciest.balance * priciest.interest_rate) / 12) / 100, priciest.currency)} de interés al mes` });
  const spend = f.avgExpense || m.expense;
  if (spend > 0 && f.available > 0) {
    const cover = Math.round((f.available / spend) * 10) / 10;
    out.push({ tone: cover >= 3 ? "good" : "warn", title: `Tu saldo cubre ${cover} ${cover === 1 ? "mes" : "meses"} de gastos`, detail: cover >= 3 ? "Ya tienes un fondo de emergencia básico." : `Para 3 meses te faltan ${M(Math.max(0, spend * 3 - f.available))}.`, calc: `${M(f.available)} ÷ ${M(spend)} = ${cover}` });
  }
  for (const b of f.budgets.filter((x) => x.pct >= 80).slice(0, 2)) out.push({ tone: b.pct > 100 ? "bad" : "warn", title: `${b.name}: ${b.pct}% del presupuesto`, detail: b.left >= 0 ? `Te quedan ${M(b.left)} este mes.` : `Te pasaste por ${M(-b.left)}.`, calc: `${M(b.used)} ÷ ${M(b.limit)} = ${b.pct}%` });
  if (f.subsMonthly > 0 && income > 0 && f.subsMonthly / income > 0.05) out.push({ tone: "warn", title: "Revisa tus suscripciones", detail: "Cancela las que no usaste este mes.", calc: `${M(f.subsMonthly)} al mes × 12 = ${M(f.subsMonthly * 12)} al año` });
  if (f.receivable > 0) out.push({ tone: "violet", title: `Tienes ${M(f.receivable)} por cobrar`, detail: "Un recordatorio amable hoy puede mejorar tu flujo de este mes.", calc: f.debts.filter((d) => d.kind === "por_cobrar").map((d) => `${d.counterparty || d.name} ${M(d.balance, d.currency)}`).join(" + ") });
  return out;
}
