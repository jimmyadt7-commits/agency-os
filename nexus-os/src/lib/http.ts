import { NextResponse, type NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { clientMeta, ctxOf, currentUser, type User } from "./auth";
import { env } from "./env";
import type { Ctx } from "./db";
import { AppError } from "./errors";

export { AppError };
type In<P> = { req: NextRequest; params: P; user: User; ctx: Ctx; body: <T>(s: z.ZodType<T>) => Promise<T>; q: URLSearchParams };
type Args<P> = { params: Promise<P> };

export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  return origin === env.appUrl || origin === req.nextUrl.origin || origin === `${req.nextUrl.protocol}//${req.headers.get("host")}`;
}
export function fail(e: unknown) {
  if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) return NextResponse.json({ error: e.issues.map((i) => `${i.path.join(".") || "datos"}: ${i.message}`).join(" · ") }, { status: 400 });
  const code = (e as { code?: string })?.code;
  if (code === "23505") return NextResponse.json({ error: "Ya existe un registro igual." }, { status: 409 });
  if (code === "23514" || code === "22P02" || code === "23503") return NextResponse.json({ error: "Algún valor no es válido." }, { status: 400 });
  console.error("[nexus]", e);
  return NextResponse.json({ error: "Error interno. Revisa el registro del servidor." }, { status: 500 });
}
const reader = (req: NextRequest) => async <T,>(s: z.ZodType<T>) => s.parse(await req.json().catch(() => ({})));

/** Ruta autenticada: sesión, origen (CSRF), contexto RLS y errores en español. */
export function route<P = Record<string, never>>(fn: (i: In<P>) => Promise<unknown>) {
  return async (req: NextRequest, a: Args<P>) => {
    try {
      if (req.method !== "GET" && !sameOrigin(req)) throw new AppError("Origen no permitido", 403);
      const user = await currentUser();
      if (!user) throw new AppError("Sesión requerida", 401);
      const out = await fn({ req, params: await a.params, user, ctx: ctxOf(user, (await clientMeta()).ip), body: reader(req), q: req.nextUrl.searchParams });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) { return fail(e); }
  };
}
export function open_<P = Record<string, never>>(fn: (i: Omit<In<P>, "user" | "ctx">) => Promise<unknown>, csrf = true) {
  return async (req: NextRequest, a: Args<P>) => {
    try {
      if (csrf && req.method !== "GET" && !sameOrigin(req)) throw new AppError("Origen no permitido", 403);
      const out = await fn({ req, params: await a.params, body: reader(req), q: req.nextUrl.searchParams });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) { return fail(e); }
  };
}
