import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/auth";
import { open_ } from "@/lib/http";
export const GET = open_(async () => { const [n] = await sql`select count(*)::int as n from nexus.users`, u = await currentUser(); return { setup: n!.n === 0, needsToken: !env.isLocal, user: u && { name: u.name } }; });
