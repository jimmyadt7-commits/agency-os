import { z } from "zod";
import { decide } from "@/lib/approvals";
import { route } from "@/lib/http";
export const POST = route<{ id: string }>(async ({ ctx, params, body }) => decide(ctx, z.uuid().parse(params.id), (await body(z.object({ approve: z.boolean() }))).approve));
