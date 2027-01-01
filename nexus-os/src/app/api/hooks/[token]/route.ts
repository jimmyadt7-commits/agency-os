import { sql } from "@/lib/db";
import { sha256 } from "@/lib/crypto";
import { allow } from "@/lib/auth";
import { open_, AppError } from "@/lib/http";
import { startRun } from "@/lib/automation/engine";
import type { Graph } from "@/lib/automation/nodes";
/** Entrada pública: el token de la URL identifica el flujo. Todo lo recibido se trata como contenido externo. */
export const POST = open_<{ token: string }>(async ({ req, params }) => {
  const h = sha256(params.token); if (!(await allow(`hook:${h}`, 60, 1))) throw new AppError("Demasiadas solicitudes", 429);
  const [a] = await sql`select id, user_id, enabled, graph from nexus.automations where webhook_hash = ${h}`; if (!a) throw new AppError("No encontrado", 404);
  const t = (a.graph as Graph).nodes.find((n) => n.type === "disparador"); if (!a.enabled || t?.data.mode !== "webhook") throw new AppError("El flujo no está activo", 409);
  const raw = await req.text(); if (raw.length > 256_000) throw new AppError("Demasiado grande", 413);
  let data: unknown = raw; try { data = raw ? JSON.parse(raw) : {}; } catch { /* texto plano */ }
  return { ok: true, run: await startRun({ userId: a.user_id, demo: false, actor: "webhook" }, a.id, "webhook", data, true) };
}, false);
