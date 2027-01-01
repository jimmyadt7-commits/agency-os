import { z } from "zod";
import { as } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, async (tx) => ({ unread: (await tx`select count(*)::int as n from nexus.notifications where read_at is null`)[0]!.n, approvals: (await tx`select count(*)::int as n from nexus.approvals where status = 'pendiente' and expires_at > now()`)[0]!.n, items: await tx`select id, title, body, kind, link, read_at, created_at from nexus.notifications order by created_at desc limit 50` })));
export const POST = route(async ({ ctx, body }) => { const { id } = await body(z.object({ id: z.uuid().optional() })); await as(ctx, (tx) => (id ? tx`update nexus.notifications set read_at = now() where id = ${id}` : tx`update nexus.notifications set read_at = now() where read_at is null`)); });
