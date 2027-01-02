import { audit, sql } from "@/lib/db";
import { allow } from "@/lib/auth";
import { backup, restore } from "@/lib/backup";
import { verifyPassword } from "@/lib/crypto";
import { route, AppError } from "@/lib/http";
/** Reemplaza los datos actuales por los de un archivo .nxb. Antes guarda una copia de lo que hay. */
export const POST = route(async ({ req, user, ctx }) => {
  const f = await req.formData().catch(() => null), file = f?.get("file"), password = f?.get("password");
  if (!(file instanceof File) || typeof password !== "string") throw new AppError("Falta el archivo o la contraseña"); if (file.size > 200_000_000) throw new AppError("El archivo es demasiado grande", 413);
  if (!(await allow(`clave:${user.id}`, 8, 15))) throw new AppError("Demasiados intentos", 429);
  const [u] = await sql`select password_hash from nexus.users where id = ${user.id}`; if (!(await verifyPassword(password, u!.password_hash))) throw new AppError("La contraseña no es correcta", 403);
  const box = Buffer.from(await file.arrayBuffer()); await backup(ctx); const r = await restore(user.id, box);
  await audit({ ...ctx, userId: r.userId }, "restaurar respaldo", "backups", null, { filas: r.rows, fecha: r.at }); return { rows: r.rows, at: r.at };
});
