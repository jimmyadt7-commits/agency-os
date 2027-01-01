import { as } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select c.id, c.title, c.pinned, c.updated_at, a.slug as agent from nexus.conversations c left join nexus.agents a on a.id = c.agent_id order by c.pinned desc, c.updated_at desc limit 100`));
