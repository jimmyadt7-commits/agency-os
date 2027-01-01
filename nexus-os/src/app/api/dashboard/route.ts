import { as } from "@/lib/db";
import { route } from "@/lib/http";
import { business, daySummary } from "@/lib/insights";
import { finance } from "@/lib/finance";
import { total, streak } from "@/lib/xp";
import { levelOf } from "@/lib/levels";
export const GET = route(async ({ ctx }) => {
  const [day, fin, biz, xp, racha, rest] = await Promise.all([daySummary(ctx), finance(ctx), business(ctx), total(ctx), streak(ctx), as(ctx, async (tx) => ({
    agents: await tx`select id, slug, name, role, color, status, last_active, (select count(*)::int from nexus.agent_tasks t where t.agent_id = a.id and t.status in ('en_cola','ejecutando')) as busy from nexus.agents a order by created_at, slug`,
    activity: await tx`select id, actor, action, entity, detail, created_at from nexus.audit_log order by created_at desc limit 14`, approvals: (await tx`select count(*)::int as n from nexus.approvals where status = 'pendiente' and expires_at > now()`)[0]!.n,
    gmail: (await tx`select status from nexus.integrations where slug = 'gmail'`)[0]?.status ?? null, brief: (await tx`select body, created_at from nexus.notifications where title = 'Tu día de hoy' order by created_at desc limit 1`)[0] ?? null }))]);
  return { day, fin, biz: { pipeline: biz.pipeline, mrr: biz.mrr, income: biz.income, open: biz.open, wonMonth: biz.wonMonth }, xp: { total: xp, ...levelOf(xp) }, streak: racha, ...rest };
});
