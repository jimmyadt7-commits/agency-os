import { z } from "zod";
import { audit, sql } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ user }) => (await sql`select id, user_agent, ip, method, created_at, last_seen from nexus.sessions where user_id = ${user.id} and expires_at > now() order by last_seen desc`).map((s) => ({ ...s, current: s.id === user.sessionId })));
export const DELETE = route(async ({ user, q, ctx }) => {
  if (q.get("id") === "otras") await sql`delete from nexus.sessions where user_id = ${user.id} and id <> ${user.sessionId}`;
  else await sql`delete from nexus.sessions where user_id = ${user.id} and id = ${z.uuid().parse(q.get("id"))}`;
  await audit(ctx, "cerrar sesión remota");
});
