import { z } from "zod";
import { notify, sql } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { allow } from "@/lib/auth";
import { open_, AppError } from "@/lib/http";
import { today } from "@/lib/time";
const pct = z.number().min(0).max(100).nullish(), Body = z.object({ version: z.string().max(20), platform: z.string().max(120), cpu: pct, ram: pct, disk: pct, temp: z.number().min(-50).max(200).nullish(), gpu: pct, gpu_name: z.string().max(120).nullish(), ram_gb: z.number().nullish(), cpu_name: z.string().max(120).nullish(), uptime: z.number().min(0).nullish(), battery: pct,
  disks: z.array(z.object({ name: z.string().max(120), pct: z.number(), free_gb: z.number() })).max(20).default([]), services: z.array(z.object({ name: z.string().max(60), ok: z.boolean(), detail: z.string().max(200).default("") })).max(30).default([]) });
/** El agente local sólo envía métricas; este punto nunca devuelve órdenes al equipo. */
export const POST = open_(async ({ req, body }) => {
  const t = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "", [d] = await sql`select id, user_id, name from nexus.devices where token_hash = ${sha256(t)}`;
  if (!d) throw new AppError("Dispositivo no autorizado", 401); if (!(await allow(`dispositivo:${d.id}`, 30, 1))) throw new AppError("Demasiadas muestras", 429);
  const b = await body(Body);
  await sql`update nexus.devices set last_seen = now(), latest = ${sql.json(b as never)}, platform = ${b.platform}, agent_version = ${b.version} where id = ${d.id}`;
  await sql`insert into nexus.device_metrics (user_id, device_id, cpu, ram, disk, temp, gpu) values (${d.user_id}, ${d.id}, ${b.cpu ?? null}, ${b.ram ?? null}, ${b.disk ?? null}, ${b.temp ?? null}, ${b.gpu ?? null})`;
  const ctx = { userId: d.user_id, demo: false };
  if ((b.disk ?? 0) >= 92) await notify(ctx, { title: `${d.name}: disco casi lleno`, body: `Uso del ${Math.round(b.disk!)}%.`, kind: "error", link: "/dispositivos", dedupe: `disco:${d.id}:${today()}` });
  if ((b.temp ?? 0) >= 92) await notify(ctx, { title: `${d.name}: temperatura alta`, body: `${Math.round(b.temp!)} °C.`, kind: "error", link: "/dispositivos", dedupe: `temp:${d.id}:${today()}` });
}, false);
