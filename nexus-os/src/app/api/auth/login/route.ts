import { z } from "zod";
import { audit, sql } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { allow, clearAttempts, clientMeta, createSession } from "@/lib/auth";
import { open_, AppError } from "@/lib/http";
let dummy: Promise<string> | undefined;
export const POST = open_(async ({ body }) => {
  const b = await body(z.object({ email: z.string().max(200).transform((v) => v.trim().toLowerCase()), password: z.string().max(200) })), { ip } = await clientMeta();
  if (!(await allow(`login:${ip}`, 12, 15)) || !(await allow(`cuenta:${b.email}`, 12, 15))) throw new AppError("Demasiados intentos. Espera 15 minutos.", 429);
  const [u] = await sql`select id, password_hash from nexus.users where email = ${b.email}`;
  const ok = await verifyPassword(b.password, u?.password_hash ?? (await (dummy ??= hashPassword("cuenta inexistente"))));
  if (!u || !ok) { if (u) await audit({ userId: u.id, demo: false, ip }, "acceso fallido"); throw new AppError("Correo o contraseña incorrectos", 401); }
  await clearAttempts(`login:${ip}`); await clearAttempts(`cuenta:${b.email}`);
  await createSession(u.id, "clave"); await audit({ userId: u.id, demo: false, ip }, "iniciar sesión", undefined, null, { metodo: "contraseña" });
});
