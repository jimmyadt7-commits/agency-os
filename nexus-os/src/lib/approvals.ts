// Decisión de aprobaciones: una sola vez, con vencimiento, y continuación del origen (agente o flujo).
import { as, audit, type Ctx, type Row } from "./db";
import { AppError } from "./errors";
import { execute } from "./ai/tools";
import { enqueue } from "./jobs";
import { sendHook } from "./automation/engine";

export async function decide(ctx: Ctx, id: string, approve: boolean) {
  const [a] = await as(ctx, (tx) => tx`update nexus.approvals set status = ${approve ? "aprobada" : "rechazada"}, decided_at = now() where id = ${id} and status = 'pendiente' and expires_at > now() returning *`);
  if (!a) throw new AppError("Esta aprobación ya fue resuelta o venció", 409);
  let text = "Rechazada. No se ejecutó nada.", failed = false;
  if (approve) {
    if (a.tool === "continuar") text = "Aprobado";
    else if (a.tool === "webhook_salida") try { text = await sendHook(a.args.url, a.args.body); } catch (e) { failed = true; text = e instanceof AppError ? e.message : "No se pudo enviar"; }
    else {
      const [agent] = a.agent_id ? await as(ctx, (tx) => tx`select * from nexus.agents where id = ${a.agent_id}`) : [];
      const r = await execute(ctx, a.tool, a.args, { agent: agent as Row | undefined, taskId: a.task_id, runId: a.run_id, tainted: false, approved: true });
      text = r.text; failed = r.status === "error";
    }
    await as(ctx, (tx) => tx`update nexus.approvals set status = ${failed ? "error" : "ejecutada"}, result = ${text} where id = ${id}`);
  }
  await audit(ctx, approve ? "aprobar" : "rechazar", "approvals", id, { resumen: a.summary, resultado: text.slice(0, 300) });
  if (a.run_id) await enqueue(ctx, "automatizacion", { runId: a.run_id, resume: { approved: approve, text, error: failed } }, { max: 1 });
  if (a.task_id) await as(ctx, async (tx) => {
    const line = `\n\n**${a.summary}:** ${text}`;
    const [left] = await tx`select count(*)::int as n from nexus.approvals where task_id = ${a.task_id} and status = 'pendiente'`;
    await tx`update nexus.agent_tasks set result = coalesce(result, '') || ${line}, status = case when status = 'esperando_aprobacion' and ${left!.n} = 0 then 'completada' else status end, finished_at = case when ${left!.n} = 0 then now() else finished_at end where id = ${a.task_id}`;
  });
  return { text, failed };
}
