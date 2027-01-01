import { z } from "zod";
import { as } from "@/lib/db";
import { route } from "@/lib/http";
import { today } from "@/lib/time";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select routine_id, done from nexus.routine_logs where day = ${today()}`));
export const POST = route(async ({ ctx, body }) => { const b = await body(z.object({ id: z.uuid(), done: z.array(z.number().int().min(0).max(60)).max(60) })); await as(ctx, (tx) => tx`insert into nexus.routine_logs (routine_id, day, done) values (${b.id}, ${today()}, ${b.done}) on conflict (routine_id, day) do update set done = excluded.done`); });
