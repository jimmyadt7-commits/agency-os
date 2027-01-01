import { cookies, headers } from "next/headers";
import { sql, type Ctx } from "./db";
import { env } from "./env";
import { sha256, token } from "./crypto";
import { parseSettings, type Settings } from "./settings";

export const cookieName = () => (env.secure ? "__Host-nexus" : "nexus_session");
const DAYS = 30;
export type User = { id: string; email: string; name: string; settings: Settings; sessionId: string };

export async function clientMeta() {
  const h = await headers();
  return { ip: (h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim() || "local", ua: (h.get("user-agent") || "").slice(0, 300) };
}
export async function createSession(userId: string, method: "clave" | "passkey") {
  const t = token(), { ip, ua } = await clientMeta();
  await sql`delete from nexus.sessions where expires_at < now()`;
  await sql`insert into nexus.sessions (user_id, token_hash, user_agent, ip, method, expires_at)
    values (${userId}, ${sha256(t)}, ${ua}, ${ip}, ${method}, now() + ${`${DAYS} days`}::interval)`;
  (await cookies()).set(cookieName(), t, { httpOnly: true, secure: env.secure, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(cookieName())?.value;
  if (!t) return null;
  const [r] = await sql`select u.id, u.email, u.name, u.settings, s.id as sid, s.last_seen < now() - interval '5 minutes' as stale
    from nexus.sessions s join nexus.users u on u.id = s.user_id where s.token_hash = ${sha256(t)} and s.expires_at > now()`;
  if (!r) return null;
  if (r.stale) await sql`update nexus.sessions set last_seen = now() where id = ${r.sid}`;
  return { id: r.id, email: r.email, name: r.name, settings: parseSettings(r.settings), sessionId: r.sid };
}
export const ctxOf = (u: User, ip?: string): Ctx => ({ userId: u.id, demo: u.settings.demo, ip });
export async function endSession() {
  const jar = await cookies(), t = jar.get(cookieName())?.value;
  if (t) await sql`delete from nexus.sessions where token_hash = ${sha256(t)}`;
  jar.delete(cookieName());
}
/** Ventana deslizante en base de datos. Devuelve false si se superó el límite. */
export async function allow(key: string, limit: number, minutes: number) {
  await sql`delete from nexus.attempts where at < now() - interval '1 day'`;
  const [r] = await sql`select count(*)::int as n from nexus.attempts where key = ${key} and at > now() - ${`${minutes} minutes`}::interval`;
  if (r!.n >= limit) return false;
  await sql`insert into nexus.attempts (key) values (${key})`;
  return true;
}
export const clearAttempts = (key: string) => sql`delete from nexus.attempts where key = ${key}`;
