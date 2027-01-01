import { z } from "zod";
import { as } from "@/lib/db";
import { route, AppError } from "@/lib/http";
type P = { id: string };
export const GET = route<P>(async ({ ctx, params }) => as(ctx, async (tx) => { const [c] = await tx`select c.*, a.slug as agent from nexus.conversations c left join nexus.agents a on a.id = c.agent_id where c.id = ${params.id}`; if (!c) throw new AppError("Conversación no encontrada", 404); return { ...c, messages: await tx`select id, role, content, attachments, steps, engine, tokens_in, tokens_out, cost, created_at from nexus.messages where conversation_id = ${params.id} order by created_at` }; }));
export const PATCH = route<P>(async ({ ctx, params, body }) => { const b = await body(z.object({ title: z.string().trim().min(1).max(120).optional(), pinned: z.boolean().optional() })); if (Object.keys(b).length) await as(ctx, (tx) => tx`update nexus.conversations set ${tx(b)} where id = ${params.id}`); });
export const DELETE = route<P>(async ({ ctx, params }) => { await as(ctx, (tx) => tx`delete from nexus.conversations where id = ${params.id}`); });
