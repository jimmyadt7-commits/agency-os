import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { finishOauth } from "@/lib/integrations";
import { route, AppError } from "@/lib/http";
export const GET = route(async ({ ctx, q }) => {
  const back = (p: string) => NextResponse.redirect(`${env.appUrl}/integraciones?${p}`);
  try {
    const [c] = await sql`delete from nexus.challenges where purpose = 'oauth' and value = ${q.get("state") ?? ""} and user_id = ${ctx.userId} and expires_at > now() returning data`;
    if (!c) throw new AppError("La solicitud venció. Vuelve a conectar."); if (!q.get("code")) throw new AppError("No se autorizó el acceso");
    const r = await finishOauth(ctx, c.data.slug, q.get("code")!, c.data.verifier); return back(r.ok ? `ok=${c.data.slug}` : `error=${encodeURIComponent(r.error ?? "")}`);
  } catch (e) { return back(`error=${encodeURIComponent(e instanceof AppError ? e.message : "No se pudo completar la conexión")}`); }
});
