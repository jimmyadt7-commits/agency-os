import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { token } from "@/lib/crypto";
import { env } from "@/lib/env";
import { authorizeUrl } from "@/lib/integrations";
import { route, AppError } from "@/lib/http";
export const GET = route<{ slug: string }>(async ({ ctx, params }) => {
  const state = token(), verifier = token(48);
  try { const url = await authorizeUrl(ctx, params.slug, state, createHash("sha256").update(verifier).digest("base64url")); await sql`insert into nexus.challenges (purpose, value, data, user_id) values ('oauth', ${state}, ${sql.json({ slug: params.slug, verifier })}, ${ctx.userId})`; return NextResponse.redirect(url); }
  catch (e) { return NextResponse.redirect(`${env.appUrl}/integraciones?error=${encodeURIComponent(e instanceof AppError ? e.message : "No se pudo iniciar la conexión")}`); }
});
