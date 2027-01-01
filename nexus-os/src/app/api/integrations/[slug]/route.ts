import { z } from "zod";
import { disconnect, saveConfig, syncIntegration, testIntegration } from "@/lib/integrations";
import { integration } from "@/lib/integrations/catalog";
import { route, AppError } from "@/lib/http";
type P = { slug: string };
export const PUT = route<P>(async ({ ctx, params, body }) => { await saveConfig(ctx, params.slug, await body(z.record(z.string(), z.string().max(5000)))); return integration(params.slug)?.auth === "token" ? testIntegration(ctx, params.slug) : { ok: true, authorize: true }; });
export const POST = route<P>(async ({ ctx, params, q }) => { if (q.get("do") === "sync") return syncIntegration(ctx, params.slug); const r = await testIntegration(ctx, params.slug); if (!r.ok) throw new AppError(r.error!, 502); return r; });
export const DELETE = route<P>(async ({ ctx, params }) => disconnect(ctx, params.slug));
