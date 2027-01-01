import { route } from "@/lib/http";
import { bizDocPdf } from "@/lib/reports";
export const GET = route<{ id: string }>(async ({ ctx, params, user }) => { const d = await bizDocPdf(ctx, params.id, user.name); return new Response(new Uint8Array(d.body), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${d.name}"`, "cache-control": "no-store" } }); });
