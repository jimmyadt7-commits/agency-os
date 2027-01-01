import { z } from "zod";
import * as data from "@/lib/data";
import { route, AppError } from "@/lib/http";
import { today } from "@/lib/time";
/** Registra un pago o cobro ya hecho por la persona: actualiza saldo, próxima fecha y, si se pide, el movimiento. */
export const POST = route(async ({ ctx, body }) => {
  const b = await body(z.object({ kind: z.enum(["deuda", "suscripción", "cobro"]), id: z.uuid(), amount: z.number().positive(), account_id: z.uuid().nullable(), register: z.boolean() })), now = today();
  let income = b.kind === "cobro", row;
  if (b.kind === "deuda") {
    row = await data.get(ctx, "debts", b.id); income = row.kind === "por_cobrar";
    if (b.amount > row.balance) throw new AppError("El abono es mayor que el saldo pendiente");
    await data.create(ctx, "debt_payments", { debt_id: b.id, amount: b.amount, day: now });
    if (row.next_due && b.amount < row.balance) await data.update(ctx, "debts", b.id, { next_due: data.nextCycle(row.next_due, "mensual") });
  } else {
    const k = b.kind === "cobro" ? "recurring" : "subscriptions"; row = await data.get(ctx, k, b.id);
    if (row.next_charge) await data.update(ctx, k, b.id, { next_charge: data.nextCycle(row.next_charge, row.cycle) });
  }
  if (b.register) await data.create(ctx, "transactions", { kind: income ? "ingreso" : "gasto", amount: b.amount, currency: row.currency, day: now, description: `${income ? "Cobro" : "Pago"}: ${row.name}`, account_id: b.account_id, scope: b.kind === "cobro" ? "negocio" : row.scope, ...(row.client_id ? { client_id: row.client_id } : {}) });
});
