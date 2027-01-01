// Integraciones y modelos contra servidores simulados: verifican peticiones, cifrado, estados y errores. No prueban las cuentas reales.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, sql, type Ctx } from "@/lib/db";
import { sealJson } from "@/lib/crypto";
import { secretAad } from "@/lib/ai/providers";
import { agentBySlug, runAgent } from "@/lib/ai/engine";
import { connected, finishOauth, authorizeUrl, listIntegrations, runAction, saveConfig, syncIntegration, testIntegration, disconnect } from "@/lib/integrations";
import { account, drop, mock } from "./helpers";
import * as data from "@/lib/data";

let c: Ctx; const seen: { m: string; url: string; auth?: string; body: string; h: Record<string, unknown> }[] = [];
let web: Awaited<ReturnType<typeof mock>>, llm: Awaited<ReturnType<typeof mock>>, claude: Awaited<ReturnType<typeof mock>>;
const now = Date.now();
beforeAll(async () => {
  c = await account("ext");
  web = await mock((q, body, res) => {
    const u = q.url!; seen.push({ m: q.method!, url: u, auth: q.headers.authorization, body, h: q.headers });
    if (u.includes("malo")) { res.statusCode = 401; return { message: "Bad credentials" }; }
    if (q.headers.authorization === "Bearer malo") { res.statusCode = 401; return { message: "Bad credentials" }; }
    if (u === "/user") return { login: "octo" }; if (u.startsWith("/user/repos")) return [{ full_name: "octo/uno", html_url: "https://github.com/octo/uno", open_issues_count: 2, pushed_at: "2027-01-01T00:00:00Z" }];
    if (u.endsWith("/getMe")) return { ok: true, result: { username: "nexus_bot" } }; if (u.endsWith("/sendMessage")) return { ok: true };
    if (u === "/token") return { access_token: "AT2", refresh_token: "RT", expires_in: 3600, scope: "a b" }; if (u.startsWith("/oauth2/v2/userinfo")) return { email: "yo@prueba.test" };
    if (u.startsWith("/gmail/v1/users/me/messages?")) return { messages: [{ id: "m1" }] }; if (u.startsWith("/gmail/v1/users/me/messages/m1")) return { id: "m1", snippet: "Hola", internalDate: String(now), labelIds: ["UNREAD", "IMPORTANT"], payload: { headers: [{ name: "From", value: '"Ana" <ana@x.test>' }, { name: "Subject", value: "Factura pendiente" }] } }; if (u.endsWith("/messages/send")) return { id: "s" };
    if (u.startsWith("/calendar/v3")) return { items: [{ id: "e1", status: "confirmed", summary: "Cita", start: { dateTime: new Date(now + 36e5).toISOString() }, end: { dateTime: new Date(now + 72e5).toISOString() } }, { id: "e2", summary: "Feriado", start: { date: "2099-01-01" }, end: { date: "2099-01-02" } }] };
    if (u.startsWith("/rest/v1/")) return [{ id: 1, nombre: "Cliente X", estado: "activo" }]; res.statusCode = 404; return {};
  });
  for (const s of ["GITHUB", "TELEGRAM", "GOOGLE"]) process.env[`NEXUS_UPSTREAM_${s}`] = web.url;
  let turn = 0;
  llm = await mock((q, body, res) => { const b = JSON.parse(body || "{}"); if (q.url!.endsWith("/models")) return { data: [{ id: "modelo-x" }] }; res.setHeader("content-type", "text/event-stream"); const s = (o: object) => res.write(`data: ${JSON.stringify(o)}\n\n`); turn++;
    if (!b.messages.some((m: { role: string }) => m.role === "tool")) { s({ choices: [{ delta: { tool_calls: [{ index: 0, id: "t1", function: { name: "registrar_movimiento", arguments: '{"tipo":"gas' } }] } }] }); s({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: 'to","monto":25,"categoria":"comida"}' } }] }, finish_reason: "tool_calls" }] }); } else s({ choices: [{ delta: { content: "Anotado." }, finish_reason: "stop" }] });
    s({ choices: [], usage: { prompt_tokens: 1000, completion_tokens: 500 } }); res.end("data: [DONE]\n\n"); return undefined; });
  claude = await mock((_q, body, res) => { const b = JSON.parse(body); seen.push({ m: "POST", url: "claude", body, h: _q.headers }); res.setHeader("content-type", "text/event-stream"); const s = (t: string, o: object) => res.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...o })}\n\n`);
    s("message_start", { message: { id: "m", type: "message", role: "assistant", model: b.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
    const last = b.messages.at(-1), tool = !(Array.isArray(last.content) && last.content.some((x: { type: string }) => x.type === "tool_result"));
    if (tool) { s("content_block_start", { index: 0, content_block: { type: "tool_use", id: "tu", name: "resumen_financiero", input: {} } }); s("content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: "{}" } }); } else { s("content_block_start", { index: 0, content_block: { type: "text", text: "" } }); s("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Tu saldo está al día." } }); }
    s("content_block_stop", { index: 0 }); s("message_delta", { delta: { stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null }, usage: { output_tokens: 20 } }); s("message_stop", {}); res.end(); return undefined; });
});
afterAll(async () => { await drop(c); await sql.end(); await Promise.all([web.close(), llm.close(), claude.close()]); });
const item = async (s: string) => (await listIntegrations(c)).find((x) => x.slug === s)!;

describe("integraciones", () => {
  it("nunca marca conectado sin respuesta real", async () => { expect((await item("github")).status).toBe("requiere_configuracion"); await saveConfig(c, "github", { token: "malo" }); expect((await item("github")).status).toBe("desconectado"); expect((await testIntegration(c, "github")).ok).toBe(false); expect(await item("github")).toMatchObject({ status: "error" }); expect(await connected(c, "github")).toBe(false); });
  it("conecta, sincroniza y no expone la clave", async () => { await saveConfig(c, "github", { token: "ghp_secreto123" }); expect(await testIntegration(c, "github")).toMatchObject({ ok: true, identity: "octo" }); expect((await syncIntegration(c, "github")).count).toBe(1); const i = await item("github"); expect(i.status).toBe("conectado"); expect(JSON.stringify(i)).not.toContain("ghp_secreto123"); const [r] = await as(c, (tx) => tx`select secret, config::text as c from nexus.integrations where slug = 'github'`); expect(r!.secret + r!.c).not.toContain("ghp_secreto123"); });
  it("OAuth de Google: PKCE, renovación, correo y calendario", async () => {
    await saveConfig(c, "gmail", { client_id: "cid", client_secret: "cs" }); const u = new URL(await authorizeUrl(c, "gmail", "st", "ch")); expect(u.searchParams.get("code_challenge_method")).toBe("S256"); expect(u.searchParams.get("scope")).toContain("gmail.readonly");
    expect(await finishOauth(c, "gmail", "code", "ver")).toMatchObject({ ok: true, identity: "yo@prueba.test" }); expect((await syncIntegration(c, "gmail")).count).toBe(1); await syncIntegration(c, "gmail"); const ms = await as(c, (tx) => tx`select * from nexus.emails`); expect(ms).toHaveLength(1); expect(ms[0]).toMatchObject({ sender: "Ana", important: true });
    await runAction(c, "gmail", "enviar", { para: "x@y.test\r\nBcc: z@z.test", asunto: "Añó", cuerpo: "Hola" }); const raw = Buffer.from(JSON.parse(seen.at(-1)!.body).raw, "base64url").toString(); expect(raw).not.toMatch(/^Bcc:/m);
    expect(await authorizeUrl(c, "google_calendar", "s", "c")).toContain("client_id=cid"); await finishOauth(c, "google_calendar", "x", "y"); expect((await syncIntegration(c, "google_calendar")).count).toBe(2); await syncIntegration(c, "google_calendar"); expect((await as(c, (tx) => tx`select 1 from nexus.events where source = 'google'`)).length).toBe(2);
  });
  it("Telegram envía sólo si está conectado y nunca en demostración", async () => { await expect(runAction(c, "telegram", "enviar", { mensaje: "x" })).rejects.toThrow("no está conectado"); await saveConfig(c, "telegram", { token: "1:A", chat_id: "9" }); await testIntegration(c, "telegram"); await runAction(c, "telegram", "enviar", { mensaje: "hola" }); expect(JSON.parse(seen.at(-1)!.body)).toEqual({ chat_id: "9", text: "hola" }); await expect(runAction({ ...c, demo: true }, "telegram", "enviar", { mensaje: "x" })).rejects.toThrow("demostración"); });
  it("Agency OS: el conector sólo emite GET", async () => { const from = seen.length; await saveConfig(c, "agency_os", { url: web.url, token: "sb_x", tables: "clientes, proyectos" }); expect((await testIntegration(c, "agency_os")).ok).toBe(true); expect((await syncIntegration(c, "agency_os")).count).toBe(2); expect(new Set(seen.slice(from).map((s) => s.m))).toEqual(new Set(["GET"])); await saveConfig(c, "agency_os", { url: web.url, token: "k", tables: "a;drop" }); expect((await testIntegration(c, "agency_os")).ok).toBe(false); });
  it("desconectar borra la credencial", async () => { await disconnect(c, "github"); expect(await item("github")).toMatchObject({ status: "requiere_configuracion", saved: false }); });
});
describe("modelos de IA", () => {
  const add = async (kind: string, url: string, x = {}) => { const id = crypto.randomUUID(); await as(c, async (tx) => { await tx`update nexus.ai_providers set is_default = false`; await tx`insert into nexus.ai_providers ${tx({ id, kind, label: kind, base_url: url, model: "modelo-x", is_default: true, price_in: 1, price_out: 2, secret: sealJson({ key: "k-123" }, secretAad(c.userId, id)), ...x })}`; }); return id; };
  it("compatible con OpenAI: herramientas en streaming, costo y registro", async () => { await add("compatible", `${llm.url}/v1`); let live = ""; const r = await runAgent({ ctx: c, agent: await agentBySlug(c), text: "gasté 25 en comida", on: (e) => { if (e.type === "texto") live += e.delta; } }); expect(r.text).toBe("Anotado."); expect(live.trim()).toBe("Anotado."); expect(r.steps[0]).toMatchObject({ tool: "registrar_movimiento", status: "ok" }); expect(r.tokensIn).toBe(2000); expect(r.cost).toBeCloseTo(0.004); expect((await data.list(c, "transactions"))[0]).toMatchObject({ amount: 25 }); });
  it("al agotar el presupuesto vuelve al motor local", async () => { await as(c, (tx) => tx`update nexus.ai_providers set monthly_budget = 0.001`); const r = await runAgent({ ctx: c, agent: await agentBySlug(c), text: "¿Cuánto dinero tengo disponible?" }); expect(r.engine).toBe("local"); expect(r.text).toMatch(/presupuesto/i); });
  it("Claude: ciclo de herramientas con el SDK", async () => { await add("anthropic", claude.url, { model: "claude-opus-5-6" }); const r = await runAgent({ ctx: c, agent: await agentBySlug(c), text: "saldo" }); expect(r.text).toBe("Tu saldo está al día."); expect(r.steps[0]).toMatchObject({ tool: "resumen_financiero", status: "ok" }); const q = JSON.parse(seen.filter((s) => s.url === "claude").at(-1)!.body); expect(q.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant", "user"]); expect(q.temperature).toBeUndefined(); });
  it("un proveedor caído da un error claro", async () => { await add("compatible", "http://127.0.0.1:9/v1"); await expect(runAgent({ ctx: c, agent: await agentBySlug(c), text: "hola" })).rejects.toThrow(/./); });
});
