import { z } from "zod";
import { as } from "@/lib/db";
import { remember } from "@/lib/ai/memory";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select m.id, m.content, m.kind, m.source, m.created_at, a.name as agent from nexus.memories m left join nexus.agents a on a.id = m.agent_id order by m.created_at desc limit 300`));
export const POST = route(async ({ ctx, body }) => { await remember(ctx, (await body(z.object({ content: z.string().trim().min(3).max(1000) }))).content); });
export const DELETE = route(async ({ ctx, q }) => { if (q.get("id") === "todas") await as(ctx, (tx) => tx`delete from nexus.memories`); else await as(ctx, (tx) => tx`delete from nexus.memories where id = ${z.uuid().parse(q.get("id"))}`); });
