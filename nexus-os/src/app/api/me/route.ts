import { z } from "zod";
import { sql } from "@/lib/db";
import { route } from "@/lib/http";
import { Settings } from "@/lib/settings";
export const GET = route(async ({ user }) => ({ id: user.id, name: user.name, email: user.email, settings: user.settings }));
export const PATCH = route(async ({ user, body }) => {
  const b = await body(z.object({ name: z.string().trim().min(2).max(80).optional(), settings: z.record(z.string(), z.unknown()).optional() }));
  const settings = Settings.parse({ ...user.settings, ...b.settings, demo: user.settings.demo });
  await sql`update nexus.users set settings = ${sql.json(settings as never)}, name = ${b.name ?? user.name} where id = ${user.id}`; return { name: b.name ?? user.name, settings };
});
