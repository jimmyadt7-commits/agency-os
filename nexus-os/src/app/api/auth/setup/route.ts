import { z } from "zod";
import { sql } from "@/lib/db";
import { env } from "@/lib/env";
import { hashPassword, safeEqual } from "@/lib/crypto";
import { allow, clientMeta, createSession } from "@/lib/auth";
import { open_, AppError } from "@/lib/http";
import { seedAccount } from "@/lib/seed";
export const POST = open_(async ({ body }) => {
  const b = await body(z.object({ name: z.string().trim().min(2).max(80), email: z.email().transform((v) => v.toLowerCase()), password: z.string().min(10, "usa al menos 10 caracteres").max(200), token: z.string().optional() }));
  if (!(await allow(`setup:${(await clientMeta()).ip}`, 10, 15))) throw new AppError("Demasiados intentos. Espera unos minutos.", 429);
  if (!env.isLocal && (!env.setupToken || !safeEqual(b.token ?? "", env.setupToken))) throw new AppError("El código de instalación no es correcto", 403);
  const hash = await hashPassword(b.password);
  const id = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7950)`;
    if ((await tx`select 1 from nexus.users limit 1`).length) throw new AppError("Esta instalación ya tiene dueño. Inicia sesión.", 409);
    return (await tx`insert into nexus.users (email, name, password_hash) values (${b.email}, ${b.name}, ${hash}) returning id`)[0]!.id as string;
  });
  await seedAccount({ userId: id, demo: false });
  await createSession(id, "clave");
});
