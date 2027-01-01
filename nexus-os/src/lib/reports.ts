import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { as, type Ctx, type Row } from "./db";
import { finance } from "./finance";
import { money } from "./money";
import { addMonths, fmtDate, fmtDateTime, monthEnd, monthName, monthStart, today } from "./time";
import { AppError } from "./errors";

export type Range = { from: string; to: string; scope?: string };
export const range = (q: URLSearchParams): Range => {
  const ok = (v: string | null) => (v && /^\d{4}-\d\d-\d\d$/.test(v) ? v : null), s = q.get("scope");
  return { from: ok(q.get("from")) ?? monthStart(addMonths(today(), -5)), to: ok(q.get("to")) ?? monthEnd(today()), scope: s === "personal" || s === "negocio" ? s : undefined };
};
const moves = (ctx: Ctx, r: Range) => as(ctx, (tx) => tx`select t.*, c.name as category, a.name as account from nexus.transactions t left join nexus.categories c on c.id = t.category_id left join nexus.accounts a on a.id = t.account_id
  where t.day between ${r.from} and ${r.to} and (${r.scope ?? null}::text is null or t.scope = ${r.scope ?? null}) order by t.day desc, t.created_at desc limit 20000`) as Promise<Row[]>;
const tag = (ctx: Ctx) => (ctx.demo ? " · DEMOSTRACIÓN, DATOS FICTICIOS" : "");

export async function financeXlsx(ctx: Ctx, r: Range) {
  const [f, xs] = await Promise.all([finance(ctx, r.scope), moves(ctx, r)]), wb = new ExcelJS.Workbook(), Q = '"Q"#,##0.00';
  wb.creator = "NEXUS OS";
  const sheet = (name: string, cols: [string, number, string?][], rows: unknown[][]) => {
    const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map(([header, width, fmt]) => ({ header, width, style: fmt ? { numFmt: fmt } : {} }));
    rows.forEach((x) => ws.addRow(x));
    const h = ws.getRow(1); h.font = { bold: true, color: { argb: "FFFFFFFF" } }; h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4615A8" } };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  };
  sheet("Resumen", [["Concepto", 38], ["Monto (GTQ)", 18, Q]], [["Disponible", f.available], ["Ingresos del mes", f.month.income], ["Gastos del mes", f.month.expense], ["Deudas", f.owed], ["Por cobrar", f.receivable], ["Bienes", f.assets], ["Patrimonio neto", f.netWorth], ["Suscripciones al mes", f.subsMonthly], [`Generado ${fmtDateTime(new Date())}${tag(ctx)}`, null]]);
  sheet("Movimientos", [["Fecha", 12, "dd/mm/yyyy"], ["Tipo", 14], ["Descripción", 40], ["Categoría", 22], ["Cuenta", 22], ["Ámbito", 12], ["Moneda", 9], ["Monto", 14, "#,##0.00"], ["Cambio", 10], ["GTQ", 14, Q]], xs.map((t) => [new Date(`${t.day}T00:00:00Z`), t.kind, t.description ?? "", t.category ?? "", t.account ?? "", t.scope, t.currency, t.amount, t.rate, t.amount_gtq]));
  sheet("Cuentas", [["Cuenta", 28], ["Tipo", 16], ["Ámbito", 12], ["Moneda", 9], ["Saldo", 16, "#,##0.00"], ["Saldo GTQ", 16, Q]], f.accounts.map((a) => [a.name, a.kind, a.scope, a.currency, a.balance, a.balanceGtq]));
  sheet("Deudas y cobros", [["Nombre", 30], ["Tipo", 14], ["Con quién", 24], ["Saldo", 16, "#,##0.00"], ["Moneda", 9], ["Cuota", 14, "#,##0.00"], ["Interés %", 11], ["Vence", 14]], f.debts.map((d) => [d.name, d.kind, d.counterparty ?? "", d.balance, d.currency, d.installment, d.interest_rate, fmtDate(d.next_due)]));
  sheet("Presupuestos", [["Categoría", 26], ["Límite", 14, Q], ["Usado", 14, Q], ["Disponible", 14, Q], ["%", 8]], f.budgets.map((b) => [b.name, b.limit, b.used, b.left, b.pct]));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const INK: [number, number, number] = [21, 24, 33], VIO: [number, number, number] = [70, 21, 168];
function pdf(title: string, sub: string) {
  const d = new jsPDF({ unit: "pt", format: "letter" });
  d.setFillColor(...INK).rect(0, 0, 612, 84, "F"); d.setTextColor(245, 247, 250).setFont("helvetica", "bold").setFontSize(20).text(title, 40, 44); d.setFont("helvetica", "normal").setFontSize(10).setTextColor(180, 186, 205).text(sub, 40, 63); d.setTextColor(...INK);
  return d;
}
const endY = (d: jsPDF) => (d as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;
const foot = (d: jsPDF, ctx: Ctx) => { const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(8).setTextColor(120, 126, 145).text(`NEXUS OS · ${fmtDateTime(new Date())}${tag(ctx)}`, 40, 772).text(`${i} de ${n}`, 572, 772, { align: "right" }); } };
const theme = { theme: "plain" as const, headStyles: { fillColor: VIO, textColor: 255, fontStyle: "bold" as const }, styles: { fontSize: 9, cellPadding: 5, lineColor: [225, 227, 235] as [number, number, number], lineWidth: { bottom: 0.5 } }, margin: { left: 40, right: 40, bottom: 48 } };
export async function financePdf(ctx: Ctx, r: Range) {
  const [f, xs] = await Promise.all([finance(ctx, r.scope), moves(ctx, r)]), d = pdf("Reporte financiero", `${fmtDate(r.from)} al ${fmtDate(r.to)} · ${r.scope ?? "personal y negocio"}${tag(ctx)}`), R = { halign: "right" as const };
  autoTable(d, { ...theme, startY: 104, head: [["Resumen", "GTQ"]], columnStyles: { 1: R }, body: [["Disponible", money(f.available)], ["Ingresos del mes", money(f.month.income)], ["Gastos del mes", money(f.month.expense)], ["Deudas", money(f.owed)], ["Por cobrar", money(f.receivable)], ["Patrimonio neto", money(f.netWorth)]] });
  autoTable(d, { ...theme, startY: endY(d) + 18, head: [["Mes", "Ingresos", "Gastos", "Diferencia"]], columnStyles: { 1: R, 2: R, 3: R }, body: f.months.map((m) => [`${monthName(m.month)} ${m.month.slice(0, 4)}`, money(m.income), money(m.expense), money(m.net)]) });
  if (f.categories.length) autoTable(d, { ...theme, startY: endY(d) + 18, head: [["Gasto del mes por categoría", "GTQ", "%"]], columnStyles: { 1: R, 2: R }, body: f.categories.map((c) => [c.name, money(c.total), `${c.pct}%`]) });
  if (xs.length) autoTable(d, { ...theme, startY: endY(d) + 18, head: [["Fecha", "Descripción", "Categoría", "Tipo", "Monto"]], columnStyles: { 4: R }, body: xs.slice(0, 1000).map((t) => [fmtDate(t.day), t.description ?? "", t.category ?? "", t.kind, money(t.amount, t.currency)]) });
  foot(d, ctx); return Buffer.from(d.output("arraybuffer"));
}
export async function bizDocPdf(ctx: Ctx, id: string, owner: string) {
  const [x] = await as(ctx, (tx) => tx`select b.*, c.name as client, c.company, c.email, p.name as project from nexus.biz_docs b left join nexus.clients c on c.id = b.client_id left join nexus.projects p on p.id = b.project_id where b.id = ${id}`);
  if (!x) throw new AppError("Documento no encontrado", 404);
  const label = { propuesta: "Propuesta", cotizacion: "Cotización", contrato: "Contrato", factura: "Factura interna" }[x.kind as string]!, d = pdf(`${label} ${x.number}`, `${x.title}${tag(ctx)}`), items = x.items as { desc: string; qty: number; price: number }[], R = { halign: "right" as const };
  d.setFontSize(10).text([`De: ${owner}`, `Para: ${[x.client, x.company].filter(Boolean).join(", ") || "Sin cliente"}`, ...(x.project ? [`Proyecto: ${x.project}`] : []), `Emisión: ${fmtDate(x.issued_on) || "sin fecha"}${x.due_on ? `    Vence: ${fmtDate(x.due_on)}` : ""}`], 40, 110, { lineHeightFactor: 1.5 });
  const sub = items.reduce((s, i) => s + i.qty * i.price, 0), M = (n: number) => money(n, x.currency);
  autoTable(d, { ...theme, startY: 182, head: [["Concepto", "Cantidad", "Precio", "Importe"]], columnStyles: { 1: R, 2: R, 3: R }, body: items.length ? items.map((i) => [i.desc, String(i.qty), M(i.price), M(i.qty * i.price)]) : [[x.title, "1", M(x.total), M(x.total)]],
    foot: [...(items.length && x.tax_rate ? [["", "", "Subtotal", M(sub)], ["", "", `Impuesto ${x.tax_rate}%`, M(x.total - sub)]] : []), ["", "", "Total", M(x.total)], ...(x.advance ? [["", "", x.advance_paid ? "Anticipo recibido" : "Anticipo solicitado", M(x.advance)]] : [])], footStyles: { fontStyle: "bold", halign: "right", textColor: INK } });
  if (x.body) { const plain = String(x.body).replace(/[#*_`>]/g, ""); let y = endY(d) + 28; d.setFontSize(10).setTextColor(...INK).setFont("helvetica", "normal"); for (const l of d.splitTextToSize(plain, 532) as string[]) { if (y > 740) { d.addPage(); y = 56; } d.text(l, 40, y); y += 14; } }
  if (x.kind === "factura") d.setFontSize(8).setTextColor(120, 126, 145).text("Documento interno de control. No sustituye una factura electrónica (FEL) de la SAT.", 40, 754);
  foot(d, ctx); return { name: `${x.number}.pdf`, body: Buffer.from(d.output("arraybuffer")) };
}
