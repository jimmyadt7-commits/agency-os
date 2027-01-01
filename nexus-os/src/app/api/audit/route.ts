import { as } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select id, actor, action, entity, entity_id, detail, ip, created_at from nexus.audit_log order by created_at desc limit 200`));
