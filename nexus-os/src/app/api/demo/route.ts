import { z } from "zod";
import { as, audit, sql } from "@/lib/db";
import { purgeDemo, seedDemo } from "@/lib/demo";
import { route } from "@/lib/http";
export const POST = route(async ({ user, ctx, body }) => {
  const { action } = await body(z.object({ action: z.enum(["entrar", "salir", "reiniciar", "borrar"]) })), demo = { ...ctx, demo: true };
  if (action === "reiniciar" || (action === "entrar" && !(await as(demo, (tx) => tx`select 1 from nexus.tasks limit 1`)).length)) await seedDemo(user.id); if (action === "borrar") await purgeDemo(user.id);
  await sql`update nexus.users set settings = settings || ${sql.json({ demo: action === "entrar" || action === "reiniciar" })} where id = ${user.id}`; await audit({ ...ctx, demo: false }, `demostración: ${action}`);
});
