import { audit } from "@/lib/db";
import { readBackup } from "@/lib/backup";
import { route } from "@/lib/http";
export const GET = route<{ id: string }>(async ({ ctx, params }) => { const b = await readBackup(ctx, params.id); await audit(ctx, "descargar respaldo", "backups", params.id); return new Response(new Uint8Array(b.box), { headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${b.name}"`, "cache-control": "no-store" } }); });
