import { z } from "zod";
import { as, audit } from "@/lib/db";
import { assign } from "@/lib/agents";
import { TOOL_NAMES } from "@/lib/ai/tools";
import { route, AppError } from "@/lib/http";
type P = { slug: string };
export const GET = route<P>(async ({ ctx, params }) => as(ctx, async (tx) => { const [a] = await tx`select id from nexus.agents where slug = ${params.slug}`; if (!a) throw new AppError("Agente no encontrado", 404); return { logs: await tx`select id, level, message, created_at, task_id from nexus.agent_logs where agent_id = ${a.id} order by created_at desc limit 80`, memories: await tx`select id, content, created_at from nexus.memories where agent_id = ${a.id} order by created_at desc limit 50` }; }));
export const PATCH = route<P>(async ({ ctx, params, body }) => {
  const b = await body(z.object({ name: z.string().trim().min(1).max(40), role: z.string().trim().min(1).max(120), personality: z.string().max(2000), instructions: z.string().max(8000), provider_id: z.uuid().nullable(), model: z.string().max(120).nullable(), tools: z.array(z.enum(TOOL_NAMES as [string, ...string[]])), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), status: z.enum(["activo", "pausado", "detenido"]), monthly_budget: z.number().min(0).nullable(), memory_enabled: z.boolean(), position: z.object({ x: z.number(), y: z.number() }) }).partial());
  if (!Object.keys(b).length) return;
  await as(ctx, (tx) => tx`update nexus.agents set ${tx({ ...b, ...(b.position ? { position: tx.json(b.position) } : {}) } as never)} where slug = ${params.slug}`);
  if (Object.keys(b).some((k) => k !== "position")) await audit(ctx, b.status ? `agente ${b.status}` : "configurar agente", "agents", params.slug, { titulo: params.slug.toUpperCase() });
});
export const POST = route<P>(async ({ ctx, params, body }) => { const b = await body(z.object({ title: z.string().trim().min(3).max(300), instructions: z.string().max(8000).default("") })); return assign(ctx, params.slug, b.title, b.instructions); });
