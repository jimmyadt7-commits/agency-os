import { as } from "@/lib/db";
import { route } from "@/lib/http";
import { achievements, stats, total } from "@/lib/xp";
import { ACHIEVEMENTS, levelOf } from "@/lib/levels";
export const GET = route(async ({ ctx }) => {
  await achievements(ctx);
  const [s, xp, r] = await Promise.all([stats(ctx), total(ctx), as(ctx, async (tx) => ({ got: await tx`select code, created_at from nexus.achievements`, spent: (await tx`select coalesce(sum(cost), 0)::int as n from nexus.rewards where claimed_at is not null`)[0]!.n as number, recent: await tx`select id, points, reason, created_at from nexus.xp_events order by created_at desc limit 20`,
    days: await tx`select ((created_at at time zone 'America/Guatemala')::date)::text as day, sum(points)::int as points from nexus.xp_events where created_at > now() - interval '120 days' group by 1 order by 1` }))]);
  return { stats: s, xp, level: levelOf(xp), balance: xp - r.spent, recent: r.recent, days: r.days, achievements: ACHIEVEMENTS.map((a) => ({ code: a.code, name: a.name, detail: a.detail, goal: a.goal, value: Math.min(a.goal, a.value(s)), at: r.got.find((g) => g.code === a.code)?.created_at ?? null })) };
});
