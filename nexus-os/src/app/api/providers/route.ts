import { z } from "zod";
import { as, audit } from "@/lib/db";
import { sealJson } from "@/lib/crypto";
import { route, AppError } from "@/lib/http";
import { KNOWN_PRICES, PROVIDERS, type ProviderKind } from "@/lib/ai/catalog";
import { secretAad } from "@/lib/ai/providers";
const Input = z.object({ kind: z.enum(Object.keys(PROVIDERS) as [ProviderKind, ...ProviderKind[]]), label: z.string().trim().min(1).max(60), base_url: z.string().trim().max(300).nullish(), key: z.string().trim().max(500).optional(), model: z.string().trim().max(120).default(""), embed_model: z.string().trim().max(120).nullish(), price_in: z.coerce.number().min(0).max(10_000).default(0), price_out: z.coerce.number().min(0).max(10_000).default(0), monthly_budget: z.coerce.number().min(0).nullish(), enabled: z.boolean().default(true), is_default: z.boolean().default(false) });
export const GET = route(async ({ ctx, user }) => as(ctx, async (tx) => ({
  budget: user.settings.aiBudget, providers: await tx`select id, kind, label, base_url, model, embed_model, enabled, is_default, price_in, price_out, monthly_budget, last_ok, last_error, secret is not null as has_key, coalesce((select sum(cost) from nexus.ai_usage u where u.provider_id = p.id and u.created_at >= date_trunc('month', now() at time zone 'America/Guatemala') at time zone 'America/Guatemala'), 0) as spent from nexus.ai_providers p order by created_at`,
  usage: await tx`select ((created_at at time zone 'America/Guatemala')::date)::text as day, sum(tokens_in)::int as tokens_in, sum(tokens_out)::int as tokens_out, sum(cost) as cost, count(*)::int as calls from nexus.ai_usage where created_at > now() - interval '30 days' group by 1 order by 1`,
  byAgent: await tx`select coalesce(a.name, 'Sistema') as name, sum(u.cost) as cost, sum(u.tokens_in + u.tokens_out)::int as tokens from nexus.ai_usage u left join nexus.agents a on a.id = u.agent_id where u.created_at > now() - interval '30 days' group by 1 order by 2 desc` })));
export const POST = route(async ({ ctx, body }) => {
  const { key, ...b } = await body(Input), p = PROVIDERS[b.kind];
  if (p.key === "requerida" && !key) throw new AppError("Falta la clave de API");
  if (b.kind === "compatible" && !b.base_url) throw new AppError("Escribe la dirección del servicio");
  const id = crypto.randomUUID(), known = KNOWN_PRICES[b.model];
  await as(ctx, async (tx) => {
    const [n] = await tx`select count(*)::int as n from nexus.ai_providers`; if (b.is_default) await tx`update nexus.ai_providers set is_default = false`;
    await tx`insert into nexus.ai_providers ${tx({ ...b, id, base_url: b.base_url || p.baseUrl, embed_model: b.embed_model ?? p.embed ?? null, monthly_budget: b.monthly_budget ?? null, price_in: b.price_in || known?.[0] || 0, price_out: b.price_out || known?.[1] || 0, is_default: b.is_default || n!.n === 0, secret: key ? sealJson({ key }, secretAad(ctx.userId, id)) : null })}`;
  });
  await audit(ctx, "agregar proveedor", "ai_providers", id, { titulo: b.label }); return { id };
});
