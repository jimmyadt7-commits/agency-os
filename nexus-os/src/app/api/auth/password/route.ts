import { z } from "zod";
import { audit, sql } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { allow } from "@/lib/auth";
import { route, AppError } from "@/lib/http";
export const POST = route(async ({ body, user, ctx }) => {
  const b = await body(z.object({ current: z.string().max(200), next: z.string().min(10, "usa al menos 10 caracteres").max(200) }));
  if (!(await allow(`clave:${user.id}`, 8, 15))) throw new AppError("Demasiados intentos. Espera 15 minutos.", 429);
  const [u] = await sql`select password_hash from nexus.users where id = ${user.id}`;
  if (!(await verifyPassword(b.current, u!.password_hash))) throw new AppError("La contraseña actual no es correcta", 403);
  await sql`update nexus.users set password_hash = ${await hashPassword(b.next)} where id = ${user.id}`;
  await sql`delete from nexus.sessions where user_id = ${user.id} and id <> ${user.sessionId}`; await audit(ctx, "cambiar contraseña");
});
