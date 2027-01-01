import { z } from "zod";
import { as, audit } from "@/lib/db";
import { sha256, token } from "@/lib/crypto";
import { env } from "@/lib/env";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, async (tx) => ({ url: env.appUrl, devices: await tx`select id, name, kind, platform, agent_version, last_seen, latest, created_at from nexus.devices order by created_at`, metrics: await tx`select device_id, cpu, ram, temp, gpu, created_at from nexus.device_metrics where created_at > now() - interval '3 hours' order by created_at` })));
export const POST = route(async ({ ctx, body }) => { const b = await body(z.object({ name: z.string().trim().min(1).max(60), kind: z.enum(["computadora", "laptop", "telefono", "servidor"]) })), t = `nxd_${token()}`; const [d] = await as(ctx, (tx) => tx`insert into nexus.devices (name, kind, token_hash) values (${b.name}, ${b.kind}, ${sha256(t)}) returning id`); await audit(ctx, "vincular dispositivo", "devices", d!.id, { titulo: b.name }); return { id: d!.id, token: t, url: env.appUrl }; });
export const DELETE = route(async ({ ctx, q }) => { await as(ctx, (tx) => tx`delete from nexus.devices where id = ${z.uuid().parse(q.get("id"))}`); await audit(ctx, "desvincular dispositivo", "devices", q.get("id")); });
