import { z } from "zod";
import * as data from "@/lib/data";
import { isEntity } from "@/lib/entities";
import { route, AppError } from "@/lib/http";
type P = { entity: string; id: string };
const key = (e: string) => { if (!isEntity(e)) throw new AppError("Entidad desconocida", 404); return e; };
export const GET = route<P>(async ({ params, ctx }) => data.get(ctx, key(params.entity), params.id));
export const PATCH = route<P>(async ({ params, ctx, body }) => data.update(ctx, key(params.entity), params.id, await body(z.record(z.string(), z.unknown()))));
export const DELETE = route<P>(async ({ params, ctx }) => data.remove(ctx, key(params.entity), params.id));
