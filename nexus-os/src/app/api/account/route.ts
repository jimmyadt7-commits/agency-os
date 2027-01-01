import { z } from "zod";
import { rm } from "node:fs/promises";
import { join, basename } from "node:path";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { verifyPassword } from "@/lib/crypto";
import { allow, endSession } from "@/lib/auth";
import { route, AppError } from "@/lib/http";
/** Elimina la cuenta, todos sus datos y los respaldos en disco. */
export const DELETE = route(async ({ user, body }) => {
  const b = await body(z.object({ password: z.string().max(200), confirm: z.literal("ELIMINAR", "escribe ELIMINAR para confirmar") })); if (!(await allow(`clave:${user.id}`, 8, 15))) throw new AppError("Demasiados intentos", 429);
  const [u] = await sql`select password_hash from nexus.users where id = ${user.id}`; if (!(await verifyPassword(b.password, u!.password_hash))) throw new AppError("La contraseña no es correcta", 403);
  for (const f of await sql`select file from nexus.backups where user_id = ${user.id} and file is not null`) await rm(join(env.backupDir, basename(f.file)), { force: true });
  await endSession(); await sql`delete from nexus.users where id = ${user.id}`;
});
