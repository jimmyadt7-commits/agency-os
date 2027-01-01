import { z } from "zod";
import { as, audit } from "@/lib/db";
import { sha256, token } from "@/lib/crypto";
import { env } from "@/lib/env";
import { nextFor, startRun } from "@/lib/automation/engine";
import { checkGraph, type Graph as G } from "@/lib/automation/nodes";
import { route, AppError } from "@/lib/http";
type P = { id: string };
const Graph = z.object({ nodes: z.array(z.object({ id: z.string().min(1).max(40), type: z.enum(["disparador", "condicion", "accion", "interno", "agente", "notificar", "aprobacion", "espera", "http"]), x: z.number(), y: z.number(), data: z.record(z.string(), z.any()) })).max(60), edges: z.array(z.object({ id: z.string().max(100), source: z.string(), target: z.string(), handle: z.enum(["si", "no"]).optional() })).max(120) });
export const PATCH = route<P>(async ({ ctx, params, body }) => {
  const b = await body(z.object({ name: z.string().trim().min(2).max(100), description: z.string().max(500).nullable(), enabled: z.boolean(), graph: Graph, max_attempts: z.number().int().min(1).max(8) }).partial());
  const [a] = await as(ctx, (tx) => tx`select * from nexus.automations where id = ${params.id}`); if (!a) throw new AppError("Automatización no encontrada", 404);
  const graph = (b.graph ?? a.graph) as G, enabled = b.enabled ?? a.enabled, bad = checkGraph(graph); if (enabled && bad.length) throw new AppError(bad.join(" "));
  await as(ctx, (tx) => tx`update nexus.automations set ${tx({ ...b, ...(b.graph ? { graph: tx.json(b.graph as never) } : {}), ...(b.graph || b.enabled !== undefined ? { next_run_at: nextFor(graph, enabled) } : {}) } as never)} where id = ${params.id}`);
  await audit(ctx, b.enabled === undefined ? "editar" : b.enabled ? "activar" : "desactivar", "automations", params.id, { titulo: a.name });
});
export const DELETE = route<P>(async ({ ctx, params }) => { await as(ctx, (tx) => tx`delete from nexus.automations where id = ${params.id}`); await audit(ctx, "eliminar", "automations", params.id); });
export const POST = route<P>(async ({ ctx, params, q }) => {
  if (q.get("do") === "webhook") { const t = token(); await as(ctx, (tx) => tx`update nexus.automations set webhook_hash = ${sha256(t)} where id = ${params.id}`); await audit(ctx, "generar webhook", "automations", params.id); return { url: `${env.appUrl}/api/hooks/${t}` }; }
  if (q.get("do") === "cancelar") { await as(ctx, async (tx) => { await tx`update nexus.automation_runs set status = 'cancelada', finished_at = now() where id = ${params.id} and status in ('ejecutando','esperando_aprobacion')`; await tx`update nexus.approvals set status = 'rechazada', decided_at = now() where run_id = ${params.id} and status = 'pendiente'`; }); return; }
  return { run: await startRun(ctx, params.id, "manual") };
});
