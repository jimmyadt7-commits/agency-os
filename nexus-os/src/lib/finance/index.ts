import { as, sql, type Ctx, type Row } from "../db";
import { parseSettings } from "../settings";
import { addMonths, monthStart, today } from "../time";
import { compute, type FinanceData } from "./compute";
export type { Finance, Insight, Payment } from "./compute";

export async function finance(ctx: Ctx, scope?: string) {
  const [u] = await sql`select settings from nexus.users where id = ${ctx.userId}`;
  const now = today();
  const d = await as(ctx, async (tx) => {
    const since = addMonths(monthStart(now), -5);
    const all = (t: string) => tx`select * from ${tx(`nexus.${t}`)}` as unknown as Promise<Row[]>;
    const [accounts, recent, older, categories, debts, budgets, subscriptions, recurring, savings, assets, invoices] = await Promise.all([
      all("accounts"), tx`select * from nexus.transactions where day >= ${since}`,
      // Lo anterior a seis meses sólo afecta saldos: se agrega para no cargar todo el historial.
      tx`select kind, scope, account_id, to_account_id, sum(amount_gtq) as amount_gtq, '1900-01-01' as day from nexus.transactions where day < ${since} group by 1, 2, 3, 4`,
      all("categories"), all("debts"), all("budgets"), all("subscriptions"), all("recurring"), all("savings"), all("assets"),
      tx`select * from nexus.biz_docs where kind = 'factura' and status in ('enviado', 'vencido', 'aceptado')`,
    ]);
    return { accounts, transactions: [...recent, ...older], categories, debts, budgets, subscriptions, recurring, savings, assets, invoices } as FinanceData;
  });
  return compute(d, now, parseSettings(u?.settings).usdRate, scope);
}
