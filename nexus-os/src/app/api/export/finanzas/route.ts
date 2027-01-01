import { audit } from "@/lib/db";
import { route } from "@/lib/http";
import { financePdf, financeXlsx, range } from "@/lib/reports";
export const GET = route(async ({ ctx, q }) => { const r = range(q), pdf = q.get("format") === "pdf", b = pdf ? await financePdf(ctx, r) : await financeXlsx(ctx, r); await audit(ctx, "exportar", "finanzas", null, { formato: pdf ? "PDF" : "Excel" }); return new Response(new Uint8Array(b), { headers: { "content-type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="finanzas-${r.from}-a-${r.to}${ctx.demo ? "-demo" : ""}.${pdf ? "pdf" : "xlsx"}"`, "cache-control": "no-store" } }); });
