// Herramientas que NEXUS y los agentes pueden ejecutar. El texto devuelto sirve tanto al modelo como al motor local.
import { z } from "zod";
import { as, audit, type Ctx, type Row } from "../db";
import { AppError } from "../errors";
import * as data from "../data";
import { finance } from "../finance";
import { business, daySummary, planWeek } from "../insights";
import { count, money } from "../money";
import { addDays, dayName, fmtDate, fmtDateTime, fmtTime, longDate, parts, relDay, today, toUtc } from "../time";
import { recall, remember, searchKnowledge } from "./memory";
import { fetchPublic, htmlToText } from "../net";
import { connected, runAction } from "../integrations";
import { enqueue } from "../jobs";

export type Risk = "lectura" | "escritura" | "sensible";
/** `tainted`: el turno ya leyó contenido externo no confiable; desde ahí toda escritura exige aprobación. */
export type Runtime = { agent?: Row | null; taskId?: string | null; runId?: string | null; tainted: boolean; approved?: boolean; depth?: number };
export type Result = { text: string; link?: string };
type Def<S extends z.ZodType> = { label: string; description: string; risk: Risk; external?: boolean; input: S; summary?: (a: z.infer<S>) => string; run: (ctx: Ctx, a: z.infer<S>, rt: Runtime) => Promise<Result> };
const tool = <S extends z.ZodType>(d: Def<S>) => d as unknown as Def<z.ZodType>;
const dayS = z.string().regex(/^\d{4}-\d\d-\d\d$/).describe("Fecha AAAA-MM-DD");
const timeS = z.string().regex(/^\d\d:\d\d$/).describe("Hora HH:MM de 24 h, horario de Guatemala");
const scopeS = z.enum(["personal", "negocio"]);
const L = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

async function findTask(ctx: Ctx, title: string) {
  const open = await data.list(ctx, "tasks", { where: { status: "!hecha" }, limit: 500 }), q = norm(title);
  const hits = open.filter((t) => norm(t.title).includes(q));
  const exact = hits.find((t) => norm(t.title) === q) ?? (hits.length === 1 ? hits[0] : undefined);
  if (!exact) throw new AppError(hits.length ? `Hay varias tareas parecidas: ${hits.slice(0, 5).map((t) => `"${t.title}"`).join(", ")}. Sé más específico.` : `No encontré una tarea pendiente llamada "${title}".`);
  return exact;
}
async function pickCategory(ctx: Ctx, kind: string, name?: string, description = "") {
  const cats = await data.list(ctx, "categories", { where: { kind } });
  const words = norm(`${name ?? ""} ${description}`);
  return cats.find((c) => name && norm(c.name) === norm(name)) ?? cats.find((c) => [c.name, ...(c.keywords as string[])].some((k) => new RegExp(`(^|\\W)${norm(k).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\W|$)`).test(words)));
}

export const TOOLS = {
  resumen_dia: tool({
    label: "Resumen del día", risk: "lectura", input: z.object({}),
    description: "Agenda, tareas vencidas y de hoy, prioridades, pagos próximos, seguimientos y hábitos. Úsala para «¿qué tengo pendiente hoy?».",
    run: async (ctx) => {
      const d = await daySummary(ctx), o: string[] = [`**${longDate(d.day)}**`];
      if (!d.events.length && !d.dueToday.length && d.priorities.length) o.push("Nada vence hoy ni tienes eventos en la agenda.");
      if (d.events.length) o.push("**Agenda**\n" + L(d.events.map((e) => `${e.all_day ? "Todo el día" : `${fmtTime(e.starts_at)}–${fmtTime(e.ends_at)}`} · ${e.title}${e.location ? ` (${e.location})` : ""}`)));
      if (d.priorities.length) o.push(`**${d.dueToday.length ? "Lo más importante" : "Lo que conviene adelantar"}**\n` + L(d.priorities.slice(0, 6).map((p) => `${p.title}: ${p.reason}`)));
      const rest = d.dueToday.filter((t) => !d.priorities.slice(0, 6).some((p) => p.id === t.id));
      if (rest.length) o.push("**También vence hoy**\n" + L(rest.map((t) => t.title)));
      if (d.payments.length) o.push("**Pagos de la semana**\n" + L(d.payments.map((p) => `${p.name}: ${money(p.amount)}, ${p.days < 0 ? "vencido " : ""}${relDay(p.day)}`)));
      const h = d.habits.filter((x) => !x.doneToday);
      if (h.length) o.push(`**Hábitos por cumplir:** ${h.map((x) => x.name).join(", ")}`);
      if (d.mails.length) o.push(`**Correos importantes sin leer:** ${d.mails.length}`);
      if (o.length === 1) o.push(d.openTasks ? `No tienes nada con fecha para hoy. Hay ${count(d.openTasks, "tarea abierta", "tareas abiertas")} sin urgencia.` : "No tienes nada pendiente registrado para hoy.");
      return { text: o.join("\n\n"), link: "/" };
    },
  }),
  listar_tareas: tool({
    label: "Listar tareas", risk: "lectura", description: "Lista tareas abiertas, filtrables por texto, ámbito o fecha límite.",
    input: z.object({ texto: z.string().optional(), ambito: scopeS.optional(), hasta: dayS.optional(), limite: z.number().int().min(1).max(50).default(20) }),
    run: async (ctx, a) => {
      const xs = await data.list(ctx, "tasks", { q: a.texto, where: { status: "!hecha", ...(a.ambito ? { scope: a.ambito } : {}) }, to: a.hasta ? toUtc(addDays(a.hasta, 1)).toISOString() : undefined, limit: a.limite });
      return { text: xs.length ? L(xs.map((t) => `${t.title}${t.due_at ? ` · vence ${relDay(parts(t.due_at).day)} ${fmtTime(t.due_at)}` : ""} · prioridad ${["baja", "media", "alta", "urgente"][t.priority - 1]}`)) : "No hay tareas abiertas con ese criterio.", link: "/tareas" };
    },
  }),
  crear_tarea: tool({
    label: "Crear tarea", risk: "escritura", description: "Crea una tarea o recordatorio. Si el usuario pide que le recuerden algo, usa `recordar: true` con fecha.",
    input: z.object({ titulo: z.string().min(1).max(300), fecha: dayS.optional(), hora: timeS.optional(), prioridad: z.number().int().min(1).max(4).default(2).describe("1 baja, 2 media, 3 alta, 4 urgente"), ambito: scopeS.default("personal"), recordar: z.boolean().default(false), minutos: z.number().int().min(5).max(600).optional().describe("Duración estimada"), notas: z.string().max(5000).optional() }),
    summary: (a) => `Crear la tarea «${a.titulo}»`,
    run: async (ctx, a) => {
      const day = a.fecha ?? (a.hora || a.recordar ? today() : undefined);
      let due = day ? toUtc(day, a.hora ?? (a.recordar ? "09:00" : "18:00")) : undefined;
      if (due && a.recordar && !a.hora && due.getTime() < Date.now() && day === today()) due = new Date(Date.now() + 3600e3);
      const t = await data.create(ctx, "tasks", { title: a.titulo, due_at: due?.toISOString(), remind_at: a.recordar ? due?.toISOString() : undefined, priority: a.prioridad, scope: a.ambito, notes: a.notas, estimate_min: a.minutos });
      return { text: `${a.recordar ? "Recordatorio creado" : "Tarea creada"}: **${t.title}**${due ? `, ${longDate(day!)} a las ${fmtTime(due)}` : ""}.`, link: "/tareas" };
    },
  }),
  completar_tarea: tool({
    label: "Completar tarea", risk: "escritura", description: "Marca como hecha una tarea abierta, buscándola por título.", input: z.object({ titulo: z.string().min(2) }), summary: (a) => `Completar «${a.titulo}»`,
    run: async (ctx, a) => { const t = await findTask(ctx, a.titulo); await data.update(ctx, "tasks", t.id, { status: "hecha" }); return { text: `Hecho: **${t.title}**. Queda registrada como completada.`, link: "/tareas" }; },
  }),
  listar_eventos: tool({
    label: "Consultar calendario", risk: "lectura", description: "Eventos entre dos fechas (por defecto los próximos 7 días).", input: z.object({ desde: dayS.optional(), hasta: dayS.optional() }),
    run: async (ctx, a) => {
      const from = a.desde ?? today(), to = a.hasta ?? addDays(from, 7);
      const xs = await data.list(ctx, "events", { from: toUtc(from).toISOString(), to: toUtc(addDays(to, 1)).toISOString(), limit: 100 });
      return { text: xs.length ? L(xs.map((e) => `${dayName(parts(e.starts_at).day)} ${fmtDate(e.starts_at)} ${e.all_day ? "todo el día" : `${fmtTime(e.starts_at)}–${fmtTime(e.ends_at)}`} · ${e.title}`)) : `Sin eventos del ${fmtDate(from)} al ${fmtDate(to)}.`, link: "/calendario" };
    },
  }),
  crear_evento: tool({
    label: "Crear evento", risk: "escritura", description: "Agenda un evento en el calendario de NEXUS.",
    input: z.object({ titulo: z.string().min(1).max(300), fecha: dayS, hora: timeS.optional(), minutos: z.number().int().min(5).max(1440).default(60), lugar: z.string().optional(), descripcion: z.string().optional() }), summary: (a) => `Agendar «${a.titulo}» el ${fmtDate(a.fecha)}`,
    run: async (ctx, a) => {
      const s = toUtc(a.fecha, a.hora ?? "00:00"), e = new Date(s.getTime() + (a.hora ? a.minutos : 1439) * 60e3);
      await data.create(ctx, "events", { title: a.titulo, starts_at: s.toISOString(), ends_at: e.toISOString(), all_day: !a.hora, location: a.lugar, description: a.descripcion });
      return { text: `Agendado: **${a.titulo}**, ${longDate(a.fecha)}${a.hora ? ` de ${fmtTime(s)} a ${fmtTime(e)}` : ", todo el día"}.`, link: "/calendario" };
    },
  }),
  planificar_semana: tool({
    label: "Planificar semana", risk: "escritura", description: "Acomoda las tareas pendientes en huecos libres. Con aplicar=false sólo propone; con aplicar=true crea los bloques en el calendario.",
    input: z.object({ aplicar: z.boolean().default(false), dias: z.number().int().min(1).max(14).default(6) }), summary: () => "Crear bloques de trabajo en el calendario",
    run: async (ctx, a) => {
      const p = await planWeek(ctx, a.dias);
      if (!p.plan.length) return { text: p.left.length ? `No encontré huecos libres para: ${p.left.join(", ")}.` : "No hay tareas pendientes por acomodar.", link: "/calendario" };
      const days = [...new Set(p.plan.map((x) => x.day))];
      const body = days.map((d) => `**${longDate(d)}**\n${L(p.plan.filter((x) => x.day === d).map((x) => `${x.start}–${x.end} · ${x.title}`))}`).join("\n\n") + (p.left.length ? `\n\nSin espacio esta semana: ${p.left.join(", ")}.` : "");
      if (!a.aplicar) return { text: `Propuesta del ${p.range}:\n\n${body}\n\nDi «aplica el plan» para crear estos bloques en tu calendario.`, link: "/calendario" };
      await as(ctx, async (tx) => { for (const x of p.plan) await tx`insert into nexus.events (title, starts_at, ends_at, category, source, external_id) values (${x.title}, ${x.startsAt}, ${x.endsAt}, 'trabajo', 'plan', ${x.id}) on conflict (user_id, is_demo, source, external_id) where external_id is not null do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at`; });
      await audit(ctx, "planificar", "events", null, { bloques: p.plan.length });
      return { text: `Listo, creé ${count(p.plan.length, "bloque")} en tu calendario:\n\n${body}`, link: "/calendario" };
    },
  }),
  registrar_movimiento: tool({
    label: "Registrar movimiento", risk: "escritura", description: "Registra un ingreso o gasto. No mueve dinero real: sólo lo anota.",
    input: z.object({ tipo: z.enum(["ingreso", "gasto"]), monto: z.number().positive(), moneda: z.enum(["GTQ", "USD"]).default("GTQ"), categoria: z.string().optional(), descripcion: z.string().max(300).default(""), fecha: dayS.optional(), ambito: scopeS.default("personal"), cuenta: z.string().optional() }), summary: (a) => `Registrar ${a.tipo} de ${money(a.monto, a.moneda)}`,
    run: async (ctx, a) => {
      const cat = await pickCategory(ctx, a.tipo, a.categoria, a.descripcion), accounts = (await data.list(ctx, "accounts")).filter((x) => !x.archived);
      const acc = a.cuenta ? accounts.find((x) => norm(x.name).includes(norm(a.cuenta!))) : accounts.filter((x) => x.scope === a.ambito).length === 1 ? accounts.find((x) => x.scope === a.ambito) : undefined;
      if (a.cuenta && !acc) throw new AppError(`No encontré la cuenta "${a.cuenta}".`);
      const t = await data.create(ctx, "transactions", { kind: a.tipo, amount: a.monto, currency: a.moneda, day: a.fecha ?? today(), description: a.descripcion || cat?.name || a.categoria || a.tipo, category_id: cat?.id, account_id: acc?.id, scope: a.ambito });
      const f = await finance(ctx), b = f.budgets.find((x) => x.name === cat?.name);
      return { text: `Registrado: ${a.tipo} de **${money(t.amount, t.currency)}**${cat ? ` en ${cat.name}` : " sin categoría"}, ${relDay(t.day)}. Disponible: ${money(f.available)}.${b ? ` Llevas ${b.pct}% del presupuesto de ${b.name}.` : ""}`, link: "/finanzas?t=movimientos" };
    },
  }),
  resumen_financiero: tool({
    label: "Resumen financiero", risk: "lectura", description: "Saldo disponible, ingresos y gastos del mes, deudas, patrimonio y próximos pagos.", input: z.object({ ambito: scopeS.optional() }),
    run: async (ctx, a) => {
      const f = await finance(ctx, a.ambito);
      if (!f.accounts.length && !f.month.n && !f.monthsUsed) return { text: "Aún no hay datos financieros registrados. Agrega una cuenta o dime, por ejemplo, «registra un ingreso de Q500».", link: "/finanzas" };
      const next = f.payments.filter((p) => p.direction === "pagar" && p.days <= 15);
      return { text: [`**Disponible: ${money(f.available)}**${a.ambito ? ` (${a.ambito})` : ""}`, f.accounts.length ? L(f.accounts.map((x) => `${x.name}: ${money(x.balance, x.currency)}`)) : "", `Este mes: ingresos ${money(f.month.income)}, gastos ${money(f.month.expense)}, diferencia ${money(f.month.net)}.`,
        f.owed || f.receivable ? `Deudas: ${money(f.owed)}. Por cobrar: ${money(f.receivable)}.` : "", `Patrimonio neto: ${money(f.netWorth)}.`, next.length ? `**Próximos pagos**\n${L(next.map((p) => `${p.name}: ${money(p.amount)}, ${p.days < 0 ? "vencido " : ""}${relDay(p.day)}`))}` : ""].filter(Boolean).join("\n\n"), link: "/finanzas" };
    },
  }),
  asesor_financiero: tool({
    label: "Asesor financiero", risk: "lectura", description: "Recomendaciones financieras con el cálculo que las sustenta y la proyección a seis meses.", input: z.object({ ambito: scopeS.optional() }),
    run: async (ctx, a) => {
      const f = await finance(ctx, a.ambito);
      if (!f.insights.length) return { text: "Necesito más movimientos registrados para darte recomendaciones con fundamento.", link: "/finanzas?t=asesor" };
      return { text: f.insights.map((i) => `**${i.title}**\n${i.detail}\n_Cálculo: ${i.calc}_`).join("\n\n") + (f.projection.length ? `\n\n**Proyección:** ${money(f.projection.at(-1)!.balance)} en seis meses. ${f.method}` : ""), link: "/finanzas?t=asesor" };
    },
  }),
  rendimiento_negocio: tool({
    label: "Rendimiento de Agency OS", risk: "lectura", description: "Ventas, embudo, ingresos recurrentes, rentabilidad, proyectos y cobros pendientes de la agencia.", input: z.object({}),
    run: async (ctx) => {
      const b = await business(ctx);
      if (!b.open && !b.closed && !b.projects.length && !b.income && !b.expense && !b.prospects.length) return { text: "Agency OS todavía no tiene datos en NEXUS. Empieza agregando prospectos, oportunidades o proyectos.", link: "/agency" };
      return { text: [`**Mes en curso:** ingresos ${money(b.income)}, gastos ${money(b.expense)}${b.margin !== null ? `, margen ${b.margin}%` : ""}.`, `**Pipeline:** ${b.open} ${b.open === 1 ? "oportunidad abierta" : "oportunidades abiertas"} por ${money(b.pipeline)}; ponderado ${money(Math.round(b.weighted))}.`, `**Cierre:** ${b.winRate === null ? "sin oportunidades cerradas" : `${b.winRate}% de ${b.closed} cerradas`}. **Recurrente:** ${money(Math.round(b.mrr))} al mes.`,
        b.projects.length ? `**Proyectos activos**\n${L(b.projects.map((p) => `${p.name}: ${p.progress}%${p.due_on ? `, entrega ${relDay(p.due_on)}` : ""}`))}` : "", b.pendingInvoices ? `**Por cobrar en facturas:** ${money(b.pendingInvoices)}.` : "", b.stale.length ? `**Prospectos sin contacto hace 7+ días:** ${b.stale.map((c) => c.name).join(", ")}.` : ""].filter(Boolean).join("\n\n"), link: "/agency" };
    },
  }),
  ideas_ingresos: tool({
    label: "Oportunidades de ingreso", risk: "lectura", description: "Acciones concretas de hoy para generar ingresos, ordenadas por cercanía al dinero, a partir del CRM, facturas y deudas por cobrar.", input: z.object({}),
    run: async (ctx) => {
      const [b, f] = await Promise.all([business(ctx), finance(ctx)]), xs: string[] = [], now = today();
      for (const i of b.invoices.slice(0, 4)) xs.push(`**Cobra ${i.number}** (${i.title}): ${money(i.total - (i.advance_paid ? i.advance : 0), i.currency)}${i.due_on ? `, ${i.due_on < now ? "venció" : "vence"} ${relDay(i.due_on)}` : ""}.`);
      for (const d of f.debts.filter((x) => x.kind === "por_cobrar").slice(0, 3)) xs.push(`**Recuerda a ${d.counterparty || d.name}** su saldo de ${money(d.balance, d.currency)}.`);
      for (const a of b.advances.filter((x) => !x.advance_paid && x.status === "aceptado").slice(0, 3)) xs.push(`**Solicita el anticipo** de ${a.title}: ${money(a.advance, a.currency)}.`);
      for (const d of (await data.list(ctx, "deals")).filter((x) => ["negociacion", "propuesta"].includes(x.stage)).sort((x, y) => y.probability - x.probability).slice(0, 4)) xs.push(`**Empuja el cierre de ${d.title}**: ${money(d.value, d.currency)} con ${d.probability}% de probabilidad.`);
      for (const c of b.stale.slice(0, 4)) xs.push(`**Retoma a ${c.name}**${c.phone ? ` (${c.phone})` : ""}: sin contacto desde ${relDay(c.last_contact ?? parts(c.created_at).day)}.`);
      for (const p of b.projects.filter((x) => x.progress >= 80).slice(0, 2)) xs.push(`**Cierra ${p.name}** (${p.progress}%) para poder facturarlo.`);
      return { text: xs.length ? `Ordenado de lo más cercano a cobrar a lo más lejano:\n\n${xs.map((x, i) => `${i + 1}. ${x}`).join("\n")}` : "No hay cobros, oportunidades ni prospectos registrados. El primer paso de hoy: agrega tres contactos que podrían necesitar un sitio web o automatización y programa su seguimiento en Agency OS.", link: "/agency" };
    },
  }),
  listar_prospectos: tool({
    label: "Consultar prospectos", risk: "lectura", description: "Prospectos del CRM y seguimientos pendientes.", input: z.object({ texto: z.string().optional() }),
    run: async (ctx, a) => {
      const xs = await data.list(ctx, "clients", { q: a.texto, where: { status: "prospecto" }, limit: 40 }), fu = await data.list(ctx, "followups", { where: { done: "false" }, limit: 20 });
      return { text: [xs.length ? L(xs.map((c) => `${c.name}${c.company ? `, ${c.company}` : ""}${c.last_contact ? ` · último contacto ${relDay(c.last_contact)}` : " · sin contactar"}`)) : "No hay prospectos registrados.", fu.length ? `**Seguimientos pendientes**\n${L(fu.map((f) => `${f.subject}, ${relDay(f.due_on)}`))}` : ""].filter(Boolean).join("\n\n"), link: "/agency?t=clientes" };
    },
  }),
  crear_prospecto: tool({
    label: "Crear prospecto", risk: "escritura", description: "Agrega un prospecto al CRM.", input: z.object({ nombre: z.string().min(1), empresa: z.string().optional(), telefono: z.string().optional(), correo: z.email().optional(), origen: z.string().optional(), notas: z.string().optional() }), summary: (a) => `Agregar a ${a.nombre} como prospecto`,
    run: async (ctx, a) => { const c = await data.create(ctx, "clients", { name: a.nombre, company: a.empresa, phone: a.telefono, email: a.correo, source: a.origen, notes: a.notas, status: "prospecto" }); return { text: `Prospecto agregado: **${c.name}**.`, link: "/agency?t=clientes" }; },
  }),
  crear_seguimiento: tool({
    label: "Programar seguimiento", risk: "escritura", description: "Programa un seguimiento comercial con un contacto del CRM.", input: z.object({ contacto: z.string(), asunto: z.string(), fecha: dayS, canal: z.enum(["whatsapp", "llamada", "correo", "reunion"]).default("whatsapp") }), summary: (a) => `Programar seguimiento con ${a.contacto}`,
    run: async (ctx, a) => { const [c] = await data.list(ctx, "clients", { q: a.contacto, limit: 1 }); await data.create(ctx, "followups", { subject: a.asunto, client_id: c?.id, due_on: a.fecha, channel: a.canal }); return { text: `Seguimiento programado${c ? ` con **${c.name}**` : ""} para ${longDate(a.fecha)}.`, link: "/agency?t=seguimientos" }; },
  }),
  estado_proyectos: tool({
    label: "Estado de proyectos", risk: "lectura", description: "Avance y entregas de los proyectos activos.", input: z.object({}),
    run: async (ctx) => { const xs = (await data.list(ctx, "projects")).filter((p) => !["entregado", "pausado"].includes(p.status)); return { text: xs.length ? L(xs.map((p) => `**${p.name}**: ${p.progress}%, ${p.status.replace("_", " ")}${p.due_on ? `, entrega ${relDay(p.due_on)}` : ", sin fecha de entrega"}`)) : "No hay proyectos activos.", link: "/agency?t=proyectos" }; },
  }),
  progreso_objetivos: tool({
    label: "Progreso de objetivos", risk: "lectura", description: "Avance de los objetivos activos.", input: z.object({}),
    run: async (ctx) => {
      const xs = await data.list(ctx, "goals", { where: { status: "activa" } });
      return { text: xs.length ? L(xs.map((g) => { const r = g.target_value - g.start_value; return `**${g.title}**: ${r ? Math.round(((g.current_value - g.start_value) / r) * 100) : 0}% (${g.current_value} de ${g.target_value}${g.unit ? ` ${g.unit}` : ""})${g.due_on ? `, límite ${fmtDate(g.due_on)}` : ""}`; })) : "No tienes objetivos activos.", link: "/metas" };
    },
  }),
  crear_nota: tool({
    label: "Crear nota", risk: "escritura", description: "Guarda una nota en Markdown.", input: z.object({ titulo: z.string().min(1), contenido: z.string(), carpeta: z.string().optional(), conocimiento: z.boolean().default(false) }), summary: (a) => `Guardar la nota «${a.titulo}»`,
    run: async (ctx, a) => { await data.create(ctx, "notes", { title: a.titulo, body: a.contenido, folder: a.carpeta, kind: a.conocimiento ? "conocimiento" : "nota" }); return { text: `Nota guardada: **${a.titulo}**.`, link: "/notas" }; },
  }),
  agregar_compra: tool({
    label: "Agregar a compras", risk: "escritura", description: "Agrega productos a la lista de compras.", input: z.object({ productos: z.array(z.string().min(1)).min(1).max(30) }), summary: (a) => `Agregar a compras: ${a.productos.join(", ")}`,
    run: async (ctx, a) => { for (const p of a.productos) await data.create(ctx, "shopping", { name: p }); return { text: `Agregado a tu lista: ${a.productos.join(", ")}.`, link: "/listas" }; },
  }),
  guardar_memoria: tool({
    label: "Guardar en memoria", risk: "escritura", description: "Recuerda un dato o preferencia duradera que el usuario pidió recordar.", input: z.object({ contenido: z.string().min(3).max(1000) }), summary: (a) => `Recordar: ${a.contenido}`,
    run: async (ctx, a, rt) => { await remember(ctx, a.contenido, { agentId: rt.agent && rt.agent.slug !== "nexus" ? rt.agent.id : null }); return { text: `Lo recordaré: ${a.contenido}`, link: "/ajustes?t=memoria" }; },
  }),
  buscar_memoria: tool({
    label: "Buscar en memoria", risk: "lectura", description: "Busca datos recordados sobre el usuario.", input: z.object({ consulta: z.string().min(2) }),
    run: async (ctx, a, rt) => { const xs = await recall(ctx, a.consulta, rt.agent?.id); return { text: xs.length ? L(xs.map((m) => m.content)) : "No tengo nada guardado sobre eso." }; },
  }),
  buscar_conocimiento: tool({
    label: "Buscar en documentos y notas", risk: "lectura", external: true, description: "Busca fragmentos en los documentos subidos y las notas.", input: z.object({ consulta: z.string().min(2) }),
    run: async (ctx, a) => { const xs = await searchKnowledge(ctx, a.consulta); return { text: xs.length ? xs.map((x) => `**${x.title}** (${x.kind})\n${x.text}`).join("\n\n") : "No encontré nada sobre eso en tus documentos ni notas.", link: "/notas" }; },
  }),
  investigar_web: tool({
    label: "Investigar en internet", risk: "lectura", external: true, description: "Busca en internet. Usa el buscador configurado en Integraciones; si no hay, Wikipedia en español.", input: z.object({ consulta: z.string().min(2).max(300) }),
    run: async (ctx, a) => {
      if (await connected(ctx, "busqueda")) return { text: await runAction(ctx, "busqueda", "buscar", { consulta: a.consulta }) };
      const r = await fetchPublic(`https://es.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=${encodeURIComponent(a.consulta)}`);
      const xs = (JSON.parse(r.body.toString()).query?.search ?? []) as Row[];
      return { text: (xs.length ? xs.map((x) => `**[${x.title}](https://es.wikipedia.org/?curid=${x.pageid})**\n${htmlToText(x.snippet)}`).join("\n\n") : "Sin resultados en Wikipedia.") + "\n\n_Fuente: Wikipedia. Conecta un buscador en Integraciones para buscar en toda la web._" };
    },
  }),
  leer_pagina: tool({
    label: "Leer página web", risk: "lectura", external: true, description: "Lee el texto de una página pública.", input: z.object({ url: z.url() }),
    run: async (_c, a) => { const r = await fetchPublic(a.url); if (r.status >= 400) throw new AppError(`La página respondió ${r.status}`); const t = r.body.toString("utf8"); return { text: (/html/.test(r.type) ? htmlToText(t) : t).slice(0, 15_000) || "La página no tiene texto legible." }; },
  }),
  resumir_correos: tool({
    label: "Leer correos importantes", risk: "lectura", external: true, description: "Correos importantes o no leídos ya sincronizados desde Gmail.", input: z.object({ limite: z.number().int().min(1).max(30).default(10) }),
    run: async (ctx, a) => {
      if (!(await connected(ctx, "gmail")) && !ctx.demo) return { text: "Gmail no está conectado. Conéctalo en Integraciones para que pueda leer tus correos.", link: "/integraciones" };
      const xs = await as(ctx, (tx) => tx`select * from nexus.emails where important or unread order by important desc, received_at desc limit ${a.limite}`);
      return { text: xs.length ? L(xs.map((m) => `**${m.sender}** · ${m.subject} (${fmtDateTime(m.received_at)})${m.snippet ? `: ${m.snippet}` : ""}`)) : "No hay correos importantes sin leer.", link: "/integraciones" };
    },
  }),
  estado_dispositivos: tool({
    label: "Estado de dispositivos", risk: "lectura", description: "CPU, RAM y servicios de los equipos con agente local.", input: z.object({}),
    run: async (ctx) => { const xs = await as(ctx, (tx) => tx`select name, last_seen, latest from nexus.devices order by name`); return { text: xs.length ? L(xs.map((d) => `**${d.name}**: ${d.last_seen && Date.now() - Date.parse(d.last_seen) < 180e3 ? `en línea, CPU ${Math.round(d.latest?.cpu ?? 0)}%, RAM ${Math.round(d.latest?.ram ?? 0)}%` : "sin conexión"}`)) : "No hay dispositivos vinculados.", link: "/dispositivos" }; },
  }),
  delegar: tool({
    label: "Delegar a un agente", risk: "escritura", description: "Encola una tarea para otro agente: atlas (estrategia), mercury (ventas), pixel (marketing), forge (tecnología), vault (finanzas), oracle (investigación).",
    input: z.object({ agente: z.enum(["nexus", "atlas", "mercury", "pixel", "forge", "vault", "oracle"]), titulo: z.string().min(3).max(200), instrucciones: z.string().max(8000).default("") }), summary: (a) => `Delegar «${a.titulo}» a ${a.agente.toUpperCase()}`,
    run: async (ctx, a, rt) => {
      if ((rt.depth ?? 0) >= 2) throw new AppError("Límite de delegaciones alcanzado.");
      const [ag] = await as(ctx, (tx) => tx`select id, name, status from nexus.agents where slug = ${a.agente}`);
      if (!ag) throw new AppError("Agente no encontrado");
      if (ag.status !== "activo") throw new AppError(`${ag.name} está ${ag.status}.`);
      const [t] = await as(ctx, (tx) => tx`insert into nexus.agent_tasks (agent_id, title, instructions, parent_id) values (${ag.id}, ${a.titulo}, ${a.instrucciones}, ${rt.taskId ?? null}) returning id`);
      await enqueue(ctx, "agente", { taskId: t!.id, depth: (rt.depth ?? 0) + 1 }, { max: 2 });
      return { text: `Encargado a **${ag.name}**: ${a.titulo}. Verás el resultado en el centro de agentes.`, link: "/agentes" };
    },
  }),
  // ── Sensibles: siempre piden aprobación ──
  enviar_correo: tool({
    label: "Enviar correo", risk: "sensible", description: "Envía un correo desde Gmail. Requiere aprobación del usuario.", input: z.object({ para: z.email(), asunto: z.string().min(1).max(300), cuerpo: z.string().min(1).max(20_000) }), summary: (a) => `Enviar correo a ${a.para}: «${a.asunto}»`,
    run: async (ctx, a) => ({ text: await runAction(ctx, "gmail", "enviar", a) }),
  }),
  enviar_telegram: tool({
    label: "Enviar mensaje de Telegram", risk: "sensible", description: "Envía un mensaje por tu bot de Telegram. Requiere aprobación.", input: z.object({ mensaje: z.string().min(1).max(4000) }), summary: (a) => `Enviar por Telegram: «${a.mensaje.slice(0, 120)}»`,
    run: async (ctx, a) => ({ text: await runAction(ctx, "telegram", "enviar", a) }),
  }),
  enviar_whatsapp: tool({
    label: "Enviar WhatsApp", risk: "sensible", description: "Envía un mensaje por la API oficial de WhatsApp. Requiere aprobación.", input: z.object({ telefono: z.string().regex(/^\+?\d{8,15}$/), mensaje: z.string().min(1).max(4000) }), summary: (a) => `Enviar WhatsApp a ${a.telefono}: «${a.mensaje.slice(0, 120)}»`,
    run: async (ctx, a) => ({ text: await runAction(ctx, "whatsapp", "enviar", a) }),
  }),
  ejecutar_n8n: tool({
    label: "Ejecutar flujo de n8n", risk: "sensible", description: "Llama a un webhook de tu n8n. Requiere aprobación.", input: z.object({ ruta: z.string().regex(/^[\w\-/]+$/).describe("Ruta del webhook, sin dominio"), datos: z.record(z.string(), z.unknown()).default({}) }), summary: (a) => `Ejecutar el webhook «${a.ruta}» en n8n`,
    run: async (ctx, a) => ({ text: await runAction(ctx, "n8n", "webhook", a) }),
  }),
  eliminar_registro: tool({
    label: "Eliminar registro", risk: "sensible", description: "Elimina una tarea, evento, nota o movimiento por su título exacto. Requiere aprobación.", input: z.object({ tipo: z.enum(["tasks", "events", "notes", "transactions"]), titulo: z.string().min(2) }), summary: (a) => `Eliminar «${a.titulo}»`,
    run: async (ctx, a) => { const xs = (await data.list(ctx, a.tipo, { q: a.titulo, limit: 20 })).filter((r) => norm(r.title ?? r.description ?? "") === norm(a.titulo)); if (xs.length !== 1) throw new AppError(xs.length ? "Hay varios registros con ese título; elimínalo desde su módulo." : "No encontré ese registro."); await data.remove(ctx, a.tipo, xs[0]!.id); return { text: `Eliminado: ${a.titulo}.` }; },
  }),
} as const;
export type ToolName = keyof typeof TOOLS;
export const TOOL_NAMES = Object.keys(TOOLS) as ToolName[];
export const isTool = (n: string): n is ToolName => Object.hasOwn(TOOLS, n);
export const specs = (names: string[]) => names.filter(isTool).map((n) => {
  const { $schema: _s, ...schema } = z.toJSONSchema(TOOLS[n].input, { io: "input" }) as Record<string, unknown>;
  return { name: n as string, description: TOOLS[n].description, schema };
});

export type Outcome = Result & { status: "ok" | "aprobacion" | "error"; label: string; approvalId?: string };
/** Única puerta de ejecución: permisos del agente, validación, aprobación, auditoría. */
export async function execute(ctx: Ctx, name: string, raw: unknown, rt: Runtime): Promise<Outcome> {
  if (!isTool(name)) return { status: "error", label: name, text: `Herramienta desconocida: ${name}` };
  const t = TOOLS[name];
  if (rt.agent && !(rt.agent.tools as string[]).includes(name)) return { status: "error", label: t.label, text: `${rt.agent.name} no tiene permiso para usar «${t.label}».` };
  const p = t.input.safeParse(raw ?? {});
  if (!p.success) return { status: "error", label: t.label, text: `Datos no válidos: ${p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
  const args = p.data as Record<string, unknown>;
  const writes = t.risk === "escritura" && !(name === "planificar_semana" && !args.aplicar);
  if (!rt.approved && (t.risk === "sensible" || (writes && rt.tainted))) {
    const summary = t.summary?.(args as never) ?? t.label;
    const reason = t.risk === "sensible" ? "Acción externa o sensible" : "Se pidió después de leer contenido externo no confiable";
    const [a] = await as(ctx, (tx) => tx`insert into nexus.approvals (agent_id, task_id, run_id, tool, args, summary, reason) values (${rt.agent?.id ?? null}, ${rt.taskId ?? null}, ${rt.runId ?? null}, ${name}, ${tx.json(args as never)}, ${summary}, ${reason}) returning id`);
    await as(ctx, (tx) => tx`insert into nexus.notifications (title, body, kind, link) values ('Aprobación pendiente', ${summary}, 'aprobacion', '/aprobaciones')`);
    return { status: "aprobacion", label: t.label, approvalId: a!.id, text: `Necesito tu aprobación para: ${summary}. No se ha ejecutado. Revísala en Aprobaciones.`, link: "/aprobaciones" };
  }
  try {
    const out = await t.run({ ...ctx, actor: rt.agent ? `agente:${rt.agent.slug}` : ctx.actor }, args as never, rt);
    if (t.external) rt.tainted = true;
    if (writes || t.risk === "sensible") await audit({ ...ctx, actor: rt.agent ? `agente:${rt.agent.slug}` : "nexus" }, `herramienta:${name}`, undefined, null, { resumen: t.summary?.(args as never) ?? t.label });
    return { ...out, status: "ok", label: t.label };
  } catch (e) {
    if (!(e instanceof AppError)) console.error("[herramienta]", name, e);
    return { status: "error", label: t.label, text: e instanceof AppError || e instanceof z.ZodError ? (e as Error).message : "La herramienta falló por un error interno." };
  }
}
