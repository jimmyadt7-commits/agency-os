import { audit, sql } from "@/lib/db";
import { route } from "@/lib/http";
export const GET = route(async ({ user }) => sql`select id, name, created_at, last_used from nexus.passkeys where user_id = ${user.id} order by created_at`);
export const DELETE = route(async ({ user, q, ctx }) => { await sql`delete from nexus.passkeys where user_id = ${user.id} and id = ${q.get("id") ?? ""}`; await audit(ctx, "eliminar passkey"); });
