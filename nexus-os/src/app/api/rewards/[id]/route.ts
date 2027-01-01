import { as, audit } from "@/lib/db";
import { route, AppError } from "@/lib/http";
import { total } from "@/lib/xp";
export const POST = route<{ id: string }>(async ({ ctx, params }) => {
  const xp = await total(ctx);
  const r = await as(ctx, async (tx) => { await tx`select pg_advisory_xact_lock(hashtext(${ctx.userId}))`; const [s] = await tx`select coalesce(sum(cost), 0)::int as n from nexus.rewards where claimed_at is not null`; const [x] = await tx`update nexus.rewards set claimed_at = now() where id = ${params.id} and claimed_at is null and cost <= ${xp - s!.n} returning name`; return x; });
  if (!r) throw new AppError("Aún no tienes suficiente experiencia para esta recompensa", 409); await audit(ctx, "canjear", "rewards", params.id, { titulo: r.name });
});
