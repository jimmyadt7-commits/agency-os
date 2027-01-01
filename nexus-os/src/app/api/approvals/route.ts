import { as } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select p.id, p.tool, p.args, p.summary, p.reason, p.status, p.result, p.created_at, p.decided_at, p.expires_at, a.name as agent, a.color, au.name as automation from nexus.approvals p left join nexus.agents a on a.id = p.agent_id left join nexus.automation_runs r on r.id = p.run_id left join nexus.automations au on au.id = r.automation_id order by (p.status = 'pendiente' and p.expires_at > now()) desc, p.created_at desc limit 80`));
