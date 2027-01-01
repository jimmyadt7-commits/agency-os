import { audit } from "@/lib/db";
import { exportJson } from "@/lib/backup";
import { route } from "@/lib/http";
export const GET = route(async ({ user, ctx }) => { const d = await exportJson(user.id); await audit(ctx, "exportar cuenta"); return new Response(JSON.stringify(d, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="nexus-mis-datos.json"', "cache-control": "no-store" } }); });
