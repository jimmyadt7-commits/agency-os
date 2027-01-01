import { z } from "zod";
import { as, audit } from "@/lib/db";
import { sealJson } from "@/lib/crypto";
import { route, AppError } from "@/lib/http";
import { PROVIDERS, type ProviderKind } from "@/lib/ai/catalog";
import { chat, listModels, providerById, recordUsage, secretAad } from "@/lib/ai/providers";
const Input = z.object({ kind: z.enum(Object.keys(PROVIDERS) as [ProviderKind, ...ProviderKind[]]), label: z.string().trim().min(1).max(60), base_url: z.string().trim().max(300).nullish(), key: z.string().trim().max(500).optional(), model: z.string().trim().max(120).default(""), embed_model: z.string().trim().max(120).nullish(), price_in: z.coerce.number().min(0).max(10_000).default(0), price_out: z.coerce.number().min(0).max(10_000).default(0), monthly_budget: z.coerce.number().min(0).nullish(), enabled: z.boolean().default(true), is_default: z.boolean().default(false) });
type P = { id: string };
export const PATCH = route<P>(async ({ ctx, params, body }) => {
  const raw = await body(z.record(z.string(), z.unknown())), { key, ...all } = Input.partial().parse(raw), b = Object.fromEntries(Object.entries(all).filter(([k]) => k in raw));
  await as(ctx, async (tx) => { if (b.is_default) await tx`update nexus.ai_providers set is_default = false`; const set = { ...b, ...(key ? { secret: sealJson({ key }, secretAad(ctx.userId, params.id)) } : {}) }; if (Object.keys(set).length) await tx`update nexus.ai_providers set ${tx(set as never)} where id = ${params.id}`; }); await audit(ctx, "editar proveedor", "ai_providers", params.id);
});
export const DELETE = route<P>(async ({ ctx, params }) => { await as(ctx, (tx) => tx`delete from nexus.ai_providers where id = ${params.id}`); await audit(ctx, "eliminar proveedor", "ai_providers", params.id); });
export const POST = route<P>(async ({ ctx, params, q }) => {
  const p = await providerById(ctx, params.id), mark = (ok: boolean, e?: string) => as(ctx, (tx) => tx`update nexus.ai_providers set last_ok = ${ok ? new Date() : tx`last_ok`}, last_error = ${e ?? null} where id = ${params.id}`);
  try {
    if (q.get("do") === "modelos") { const m = await listModels(p); await mark(true); return { models: m }; }
    if (!p.model) throw new AppError("Elige un modelo antes de probar");
    const r = await chat(p, { system: "Responde en español con una sola frase corta.", turns: [{ role: "user", text: "Confirma que la conexión funciona." }], tools: [] }); await recordUsage(ctx, p, r, null, "prueba"); await mark(true); return { text: r.text, tokens: r.tokensIn + r.tokensOut };
  } catch (e) { const m = e instanceof AppError ? e.message : "No hubo respuesta del proveedor"; await mark(false, m); throw new AppError(m, 502); }
});
