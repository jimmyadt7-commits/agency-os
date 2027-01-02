import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, sql, type Ctx } from "@/lib/db";
import * as data from "@/lib/data";
import { account, drop } from "./helpers";
import { execute } from "@/lib/ai/tools";
import { agentBySlug, runAgent } from "@/lib/ai/engine";
import { seedDemo, purgeDemo } from "@/lib/demo";
import { finance } from "@/lib/finance";
import { business, daySummary } from "@/lib/insights";
import { backup, exportJson, readBackup, restore } from "@/lib/backup";
import { advance, startRun, scheduleDue } from "@/lib/automation/engine";
import { decide } from "@/lib/approvals";
import { assign, runTask } from "@/lib/agents";
import { today } from "@/lib/time";

let a: Ctx, b: Ctx, demo: Ctx;
beforeAll(async () => { a = await account("a"); b = await account("b"); demo = { ...a, demo: true }; await seedDemo(a.userId); });
afterAll(async () => { await drop(a); await drop(b); await sql.end(); });
const say = async (ctx: Ctx, text: string) => runAgent({ ctx, agent: await agentBySlug(ctx), text });

describe("aislamiento en la base de datos", () => {
  it("otra cuenta no ve ni modifica filas ajenas", async () => {
    const t = await data.create(a, "tasks", { title: "Privada" });
    await expect(data.get(b, "tasks", t.id)).rejects.toThrow("No encontrado"); expect((await as(b, (tx) => tx`update nexus.tasks set title = 'x' where id = ${t.id} returning id`)).length).toBe(0);
    await expect(as(b, (tx) => tx`insert into nexus.tasks (title, user_id) values ('intruso', ${a.userId})`)).rejects.toThrow(/row-level security/);
  });
  it("la demostración no se mezcla con lo real", async () => {
    expect((await data.list(demo, "transactions")).length).toBeGreaterThan(80); expect(await data.list(a, "transactions")).toHaveLength(0);
    expect((await finance(a)).available).toBe(0); expect((await finance(demo)).available).toBeGreaterThan(0); expect((await business(demo)).funnel[0]!.count).toBeGreaterThan(3); expect((await daySummary(demo)).priorities.length).toBeGreaterThan(3);
  });
  it("el rol de la app no lee identidad ni altera auditoría", async () => { await expect(as(a, (tx) => tx`select * from nexus.users`)).rejects.toThrow(/permission denied/); await expect(as(a, (tx) => tx`delete from nexus.audit_log`)).rejects.toThrow(/permission denied/); });
});
describe("asistente sin proveedor de IA", () => {
  it("registra el gasto y responde el saldo real", async () => {
    const r = await say(a, "Registra un gasto de Q50 en comida."); expect(r.engine).toBe("local"); expect(r.steps[0]!.status).toBe("ok");
    const [t] = await data.list(a, "transactions"); expect(t).toMatchObject({ kind: "gasto", amount: 50, currency: "GTQ", day: today() }); expect(t!.category_id).toBeTruthy();
    expect((await say(a, "¿Cuánto dinero tengo disponible?")).text).toContain("-Q50");
  });
  it("crea el recordatorio con su trabajo en cola", async () => {
    await say(a, "Recuérdame pagar una deuda el viernes."); const t = (await data.list(a, "tasks", { q: "pagar una deuda" }))[0]!; expect(t.remind_at).toBeTruthy();
    expect((await sql`select 1 from nexus.jobs where dedupe = ${`tarea:${t.id}`} and status = 'en_cola'`).length).toBe(1);
  });
  it("correos: dice la verdad si Gmail no está conectado", async () => expect((await say(a, "Resume mis correos importantes.")).text).toContain("no está conectado"));
});
describe("permisos y aprobaciones", () => {
  it("un agente no usa herramientas sin permiso", async () => expect((await execute(a, "registrar_movimiento", { tipo: "gasto", monto: 1 }, { agent: await agentBySlug(a, "oracle"), tainted: false })).text).toContain("no tiene permiso"));
  it("lo sensible espera aprobación y se decide una sola vez", async () => {
    const n = await data.create(a, "notes", { title: "Borrar luego" }), r = await execute(a, "eliminar_registro", { tipo: "notes", titulo: "Borrar luego" }, { tainted: false });
    expect(r.status).toBe("aprobacion"); expect(await data.get(a, "notes", n.id)).toBeTruthy();
    const both = await Promise.allSettled([decide(a, r.approvalId!, true), decide(a, r.approvalId!, true)]); expect(both.filter((x) => x.status === "fulfilled")).toHaveLength(1); await expect(data.get(a, "notes", n.id)).rejects.toThrow();
  });
  it("tras leer contenido externo, toda escritura pide aprobación", async () => expect((await execute(a, "crear_tarea", { titulo: "Inyectada" }, { tainted: true })).status).toBe("aprobacion"));
  it("no se aprueba lo de otra cuenta", async () => { const r = await execute(a, "eliminar_registro", { tipo: "tasks", titulo: "xx" }, { tainted: false }); await expect(decide(b, r.approvalId!, true)).rejects.toThrow("resuelta"); });
});
describe("agentes y flujos", () => {
  it("ejecuta una tarea y guarda historial", async () => { const t = await assign(a, "vault", "Analiza mis finanzas"); await runTask(a, { taskId: t.id }); const [x] = await as(a, (tx) => tx`select * from nexus.agent_tasks where id = ${t.id}`); expect(x!.status).toBe("completada"); expect((await as(a, (tx) => tx`select 1 from nexus.agent_logs where task_id = ${t.id}`)).length).toBeGreaterThan(1); });
  it("en pausa pospone; detenido cancela", async () => {
    const t = await assign(a, "atlas", "Plan"); await as(a, (tx) => tx`update nexus.agents set status = 'pausado' where slug = 'atlas'`); expect(await runTask(a, { taskId: t.id })).toBe(1);
    await as(a, (tx) => tx`update nexus.agents set status = 'detenido' where slug = 'atlas'`); await runTask(a, { taskId: t.id }); expect((await as(a, (tx) => tx`select status from nexus.agent_tasks where id = ${t.id}`))[0]!.status).toBe("cancelada"); await expect(assign(a, "atlas", "Otra")).rejects.toThrow("detenido");
  });
  const mk = async (nodes: object[], edges: object[], max = 3) => (await as(a, (tx) => tx`insert into nexus.automations (name, graph, max_attempts) values ('Prueba', ${tx.json({ nodes: [{ id: "t", type: "disparador", x: 0, y: 0, data: { mode: "manual" } }, ...nodes], edges } as never)}, ${max}) returning id`))[0]!.id as string;
  const run = async (id: string) => (await as(a, (tx) => tx`select * from nexus.automation_runs where id = ${id}`))[0]!;
  it("el resumen diario termina en notificación", async () => { const [x] = await as(a, (tx) => tx`select id from nexus.automations where slug = 'resumen_diario'`); const id = await startRun(a, x!.id, "manual"); await advance(a, id); expect((await run(id)).status).toBe("completada"); expect((await as(a, (tx) => tx`select 1 from nexus.notifications where title = 'Tu día de hoy'`)).length).toBe(1); });
  it("pausa, aprueba y sigue; la condición elige rama", async () => {
    const au = await mk([{ id: "p", type: "aprobacion", data: { message: "¿Sigo?" } }, { id: "c", type: "condicion", data: { left: "{{trigger.n}}", op: "mayor", right: "5" } }, { id: "s", type: "notificar", data: { title: "RAMA SI" } }, { id: "n", type: "notificar", data: { title: "RAMA NO" } }], [{ id: "1", source: "t", target: "p" }, { id: "2", source: "p", target: "c" }, { id: "3", source: "c", target: "s", handle: "si" }, { id: "4", source: "c", target: "n", handle: "no" }]);
    const id = await startRun(a, au, "manual", { n: 2 }); await advance(a, id); let r = await run(id); expect(r.status).toBe("esperando_aprobacion"); await advance(a, id); expect((await run(id)).status).toBe("esperando_aprobacion");
    const d = await decide(a, r.pending.approvalId, true); await advance(a, id, { approved: true, text: d.text }); r = await run(id); expect(r.status).toBe("completada"); expect((await as(a, (tx) => tx`select title from nexus.notifications where title like 'RAMA%'`)).map((x) => x.title)).toEqual(["RAMA NO"]);
  });
  it("reintenta desde el paso fallido sin repetir los anteriores", async () => {
    const au = await mk([{ id: "x", type: "notificar", data: { title: "UNA VEZ" } }, { id: "g", type: "interno", data: { op: "sincronizar_correos" } }], [{ id: "1", source: "t", target: "x" }, { id: "2", source: "x", target: "g" }], 2);
    const id = await startRun(a, au, "manual"); await advance(a, id); expect((await run(id)).attempt).toBe(2); await advance(a, id); const r = await run(id); expect(r.status).toBe("error"); expect(r.error).toContain("Gmail no está conectado"); expect((await as(a, (tx) => tx`select 1 from nexus.notifications where title = 'UNA VEZ'`)).length).toBe(1);
  });
  it("dos programadores no duplican una ejecución", async () => { const [x] = await as(a, (tx) => tx`update nexus.automations set next_run_at = now() - interval '1 minute' where slug = 'reporte_nocturno' returning id`); await Promise.all([scheduleDue(), scheduleDue(), scheduleDue()]); expect((await as(a, (tx) => tx`select 1 from nexus.automation_runs where automation_id = ${x!.id}`)).length).toBe(1); });
});
describe("dominio", () => {
  it("abonos ajustan la deuda y factura pagada crea un solo ingreso", async () => {
    const d = await data.create(a, "debts", { name: "D", principal: 100, balance: 100 }); await data.create(a, "debt_payments", { debt_id: d.id, amount: 100 }); expect(await data.get(a, "debts", d.id)).toMatchObject({ balance: 0, status: "pagada" });
    const f = await data.create(a, "biz_docs", { kind: "factura", title: "F", items: [{ desc: "x", qty: 2, price: 50 }], tax_rate: 12 }); expect(f.total).toBe(112); expect(f.number).toMatch(/^FAC-\d{4}-001$/);
    await data.update(a, "biz_docs", f.id, { status: "pagado" }); await data.update(a, "biz_docs", f.id, { status: "enviado" }); await data.update(a, "biz_docs", f.id, { status: "pagado" }); expect((await data.list(a, "transactions", { q: f.number })).length).toBe(1);
  });
  it("valida entradas", async () => { await expect(data.create(a, "transactions", { kind: "gasto", amount: -5 })).rejects.toThrow(); await expect(data.create(a, "tasks", { title: "" })).rejects.toThrow(); await expect(data.list(a, "tasks", { where: { "id; drop": "1" } })).rejects.toThrow("Filtro"); });
});
describe("respaldo y borrado", () => {
  it("restaura exactamente lo respaldado", async () => {
    const before = await data.list(a, "debts"), k = await backup(a), { box } = await readBackup(a, k.id); expect(box.includes(Buffer.from("Prueba"))).toBe(false);
    for (const t of await data.list(a, "tasks")) await data.remove(a, "tasks", t.id); const r = await restore(a.userId, box); expect(r.rows).toBe(k.rows); expect((await data.list(a, "tasks")).length).toBeGreaterThan(0); expect((await data.list(a, "debts")).map((d) => [d.id, d.balance])).toEqual(before.map((d) => [d.id, d.balance]));
    await expect(restore(b.userId, box)).rejects.toThrow("otra cuenta");
  });
  it("la exportación no incluye credenciales", async () => expect(JSON.stringify(await exportJson(a.userId))).not.toMatch(/password_hash|token_hash|"secret"/));
  it("borrar la demostración deja intacto lo real", async () => { const n = (await data.list(a, "tasks")).length; await purgeDemo(a.userId); expect(await data.list(demo, "tasks")).toHaveLength(0); expect((await data.list(a, "tasks")).length).toBe(n); });
});
describe("instalación nueva", () => {
  it("la cuenta recién creada recupera un respaldo de otra instalación", async () => {
    const { sql } = await import("../src/lib/db"), [u] = await sql`select password_hash from nexus.users where id = ${a.userId}`, k = await backup(a), { box } = await readBackup(a, k.id), n = (await data.list(a, "tasks")).length;
    await sql`delete from nexus.users`; const id = crypto.randomUUID(); await sql`insert into nexus.users (id, email, name, password_hash) values (${id}, 'nueva@nexus.local', 'Nueva', ${u!.password_hash})`;
    const r = await restore(id, box); expect(r.userId).toBe(a.userId); expect((await data.list(a, "tasks")).length).toBe(n); expect((await sql`select id, email from nexus.users`).map((x) => [x.id, x.email])).toEqual([[a.userId, "nueva@nexus.local"]]);
  });
});
