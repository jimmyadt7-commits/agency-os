import { z } from "zod";
import * as data from "@/lib/data";
import { isEntity } from "@/lib/entities";
import { route, AppError } from "@/lib/http";
const key = (e: string) => { if (!isEntity(e)) throw new AppError("Entidad desconocida", 404); return e; };
export const GET = route<{ entity: string }>(async ({ params, ctx, q }) => {
  const where = Object.fromEntries([...q].filter(([k]) => k.startsWith("w.")).map(([k, v]) => [k.slice(2), v]));
  return data.list(ctx, key(params.entity), { where, q: q.get("q") ?? undefined, from: q.get("from") ?? undefined, to: q.get("to") ?? undefined, limit: Math.max(1, Number(q.get("limit")) || 500), offset: Math.max(0, Number(q.get("offset")) || 0) });
});
export const POST = route<{ entity: string }>(async ({ params, ctx, body }) => data.create(ctx, key(params.entity), await body(z.record(z.string(), z.unknown()))));
