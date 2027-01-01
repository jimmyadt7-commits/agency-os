import { finance } from "@/lib/finance";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx, q }) => finance(ctx, ["personal", "negocio"].includes(q.get("scope") ?? "") ? q.get("scope")! : undefined));
