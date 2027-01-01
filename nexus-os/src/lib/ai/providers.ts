import Anthropic from "@anthropic-ai/sdk";
import { as, sql, type Ctx, type Row } from "../db";
import { openJson } from "../crypto";
import { AppError } from "../errors";
import { api } from "../net";
import { monthStart, today, toUtc } from "../time";
import { parseSettings } from "../settings";
import { PROVIDERS, type ProviderKind } from "./catalog";

export type Image = { mime: string; data: string };
export type ToolCall = { id: string; name: string; args: unknown };
/** `raw` conserva el turno tal como lo devolvió el proveedor: los bloques de razonamiento deben reenviarse sin cambios. */
export type Turn = { role: "user"; text: string; images?: Image[] } | { role: "assistant"; text: string; calls?: ToolCall[]; raw?: unknown } | { role: "tools"; results: { id: string; text: string; error?: boolean }[] };
export type ToolSpec = { name: string; description: string; schema: Record<string, unknown> };
export type Provider = { id: string; kind: ProviderKind; label: string; baseUrl: string; model: string; embedModel: string | null; key: string; priceIn: number; priceOut: number; budget: number | null };
export type Reply = { text: string; calls: ToolCall[]; raw?: unknown; tokensIn: number; tokensOut: number; stop: "fin" | "herramientas" | "limite" | "rechazo" };
type Req = { system: string; turns: Turn[]; tools: ToolSpec[]; onText?: (d: string) => void; signal?: AbortSignal; maxTokens?: number };

export const secretAad = (userId: string, id: string) => `proveedor:${userId}:${id}`;
function shape(r: Row, model?: string | null): Provider {
  return { id: r.id, kind: r.kind, label: r.label, baseUrl: (r.base_url || PROVIDERS[r.kind as ProviderKind].baseUrl).replace(/\/$/, ""), model: model || r.model, embedModel: r.embed_model, key: r.secret ? openJson<{ key: string }>(r.secret, secretAad(r.user_id, r.id)).key : "", priceIn: r.price_in, priceOut: r.price_out, budget: r.monthly_budget };
}
export async function pickProvider(ctx: Ctx, agent?: Row | null): Promise<Provider | null> {
  const rows = await as(ctx, (tx) => tx`select * from nexus.ai_providers where enabled order by is_default desc, created_at`) as Row[];
  const own = agent?.provider_id ? rows.find((r) => r.id === agent.provider_id) : undefined;
  const r = own ?? rows.find((x) => x.model);
  if (!r) return null;
  const p = shape(r, own ? agent?.model : null);
  return p.model ? p : null;
}
export async function providerById(ctx: Ctx, id: string) {
  const [r] = await as(ctx, (tx) => tx`select * from nexus.ai_providers where id = ${id}`);
  if (!r) throw new AppError("Proveedor no encontrado", 404);
  return shape(r);
}
/** Comprueba los tres topes mensuales: global, por proveedor y por agente. */
export async function checkBudget(ctx: Ctx, p: Provider, agent?: Row | null) {
  const since = toUtc(monthStart(today()));
  const [u] = await sql`select settings from nexus.users where id = ${ctx.userId}`;
  const [s] = await as(ctx, (tx) => tx`select coalesce(sum(cost), 0) as total, coalesce(sum(cost) filter (where provider_id = ${p.id}), 0) as prov,
    coalesce(sum(cost) filter (where agent_id = ${agent?.id ?? null}), 0) as agente from nexus.ai_usage where created_at >= ${since}`) as Row[];
  const over = (used: number, cap: number | null | undefined) => cap != null && used >= cap;
  if (over(s!.total, parseSettings(u?.settings).aiBudget)) return "Se alcanzó el presupuesto mensual global de IA.";
  if (over(s!.prov, p.budget)) return `Se alcanzó el presupuesto mensual de ${p.label}.`;
  if (agent && over(s!.agente, agent.monthly_budget)) return `Se alcanzó el presupuesto mensual de ${agent.name}.`;
  return null;
}
export async function recordUsage(ctx: Ctx, p: Provider, r: { tokensIn: number; tokensOut: number }, agentId: string | null, purpose: string) {
  const cost = (r.tokensIn * p.priceIn + r.tokensOut * p.priceOut) / 1e6;
  await as(ctx, (tx) => tx`insert into nexus.ai_usage (provider_id, agent_id, model, tokens_in, tokens_out, cost, purpose) values (${p.id}, ${agentId}, ${p.model}, ${r.tokensIn}, ${r.tokensOut}, ${cost}, ${purpose})`);
  return cost;
}
export const chat = (p: Provider, r: Req): Promise<Reply> => (p.kind === "anthropic" ? claude(p, r) : compatible(p, r));

// ───────── Claude ─────────
const client = (p: Provider) => new Anthropic({ apiKey: p.key, baseURL: p.baseUrl, maxRetries: 2 });
async function claude(p: Provider, r: Req): Promise<Reply> {
  const messages = r.turns.map((t): Anthropic.Beta.BetaMessageParam => {
    if (t.role === "user") return { role: "user", content: [...(t.images ?? []).map((i): Anthropic.Beta.BetaImageBlockParam => ({ type: "image", source: { type: "base64", media_type: i.mime as "image/png", data: i.data } })), { type: "text", text: t.text || "(sin texto)" }] };
    if (t.role === "tools") return { role: "user", content: t.results.map((x) => ({ type: "tool_result", tool_use_id: x.id, content: x.text, is_error: !!x.error })) };
    return { role: "assistant", content: (t.raw as Anthropic.Beta.BetaContentBlockParam[]) ?? [{ type: "text", text: t.text || "…" }] };
  });
  // Los modelos 5.x pueden declinar: se activa la alternativa del lado del servidor.
  const fallback = /claude-(opus-5-[56]|sonnet-5-[56]|fable-5)/.test(p.model);
  try {
    const stream = client(p).beta.messages.stream({
      model: p.model, max_tokens: r.maxTokens ?? 16000, messages,
      system: [{ type: "text", text: r.system, cache_control: { type: "ephemeral" } }],
      tools: r.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema as Anthropic.Beta.BetaTool.InputSchema })),
      ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    } as Parameters<Anthropic["beta"]["messages"]["stream"]>[0], { signal: r.signal });
    stream.on("text", (d) => r.onText?.(d));
    const m = await stream.finalMessage();
    const u = m.usage, calls = m.stop_reason === "tool_use" ? m.content.flatMap((b) => (b.type === "tool_use" ? [{ id: b.id, name: b.name, args: b.input }] : [])) : [];
    return { text: m.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""), calls, raw: m.content, tokensIn: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), tokensOut: u.output_tokens,
      stop: m.stop_reason === "tool_use" ? "herramientas" : m.stop_reason === "refusal" ? "rechazo" : m.stop_reason === "max_tokens" ? "limite" : "fin" };
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw new AppError("Detenido", 499);
    if (e instanceof Anthropic.AuthenticationError) throw new AppError("Claude rechazó la clave API.", 502);
    if (e instanceof Anthropic.RateLimitError) throw new AppError("Claude: límite de uso alcanzado, intenta en unos minutos.", 502);
    if (e instanceof Anthropic.APIConnectionError) throw new AppError("No se pudo conectar con Claude.", 502);
    if (e instanceof Anthropic.APIError) throw new AppError(`Claude respondió ${e.status}: ${e.message.slice(0, 300)}`, 502);
    throw e;
  }
}

// ───────── API compatible con OpenAI (OpenAI, Gemini, DeepSeek, OpenRouter, Ollama, otros) ─────────
const auth = (p: Provider): Record<string, string> => (p.key ? { authorization: `Bearer ${p.key}` } : {});
async function compatible(p: Provider, r: Req): Promise<Reply> {
  const messages: unknown[] = [{ role: "system", content: r.system }];
  for (const t of r.turns) {
    if (t.role === "user") messages.push({ role: "user", content: t.images?.length ? [{ type: "text", text: t.text }, ...t.images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.data}` } }))] : t.text });
    else if (t.role === "assistant") messages.push(t.raw ?? { role: "assistant", content: t.text });
    else for (const x of t.results) messages.push({ role: "tool", tool_call_id: x.id, content: x.text });
  }
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST", headers: { "content-type": "application/json", ...auth(p) }, signal: r.signal ? AbortSignal.any([r.signal, AbortSignal.timeout(300_000)]) : AbortSignal.timeout(300_000),
    body: JSON.stringify({ model: p.model, messages, stream: true, stream_options: { include_usage: true }, ...(r.tools.length ? { tools: r.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.schema } })) } : {}) }),
  }).catch((e) => { if (r.signal?.aborted) throw new AppError("Detenido", 499); throw new AppError(`No se pudo conectar con ${p.label} (${(e as Error).name}).`, 502); });
  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    let msg = body; try { const j = JSON.parse(body); msg = (Array.isArray(j) ? j[0] : j)?.error?.message ?? body; } catch { /* texto */ }
    throw new AppError(`${p.label} respondió ${res.status}: ${String(msg).slice(0, 300)}`, 502);
  }
  let text = "", stop = "", tokensIn = 0, tokensOut = 0, buf = "";
  const calls: { id: string; name: string; args: string; extra?: object }[] = [];
  const dec = new TextDecoder();
  const line = (l: string) => {
    if (!l.startsWith("data:")) return;
    const raw = l.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    const j = JSON.parse(raw);
    if (j.error) throw new AppError(`${p.label}: ${String(j.error.message ?? j.error).slice(0, 300)}`, 502);
    if (j.usage) { tokensIn = j.usage.prompt_tokens ?? tokensIn; tokensOut = j.usage.completion_tokens ?? tokensOut; }
    const c = j.choices?.[0];
    if (!c) return;
    if (c.delta?.content) { text += c.delta.content; r.onText?.(c.delta.content); }
    for (const tc of c.delta?.tool_calls ?? []) {
      const i = tc.index ?? (tc.id ? calls.length : Math.max(0, calls.length - 1));
      const { index: _i, id, function: fn, type: _t, ...extra } = tc; // `extra` conserva firmas propias del proveedor (p. ej. Gemini)
      calls[i] ??= { id: id || `call_${i}`, name: "", args: "", extra };
      if (fn?.name) calls[i]!.name = fn.name;
      if (fn?.arguments) calls[i]!.args += fn.arguments;
    }
    if (c.finish_reason) stop = c.finish_reason;
  };
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      buf += dec.decode(chunk, { stream: true });
      const ls = buf.split("\n"); buf = ls.pop()!;
      ls.forEach((l) => line(l.trim()));
    }
    line(buf.trim());
  } catch (e) { if (r.signal?.aborted) throw new AppError("Detenido", 499); throw e; }
  const found = calls.filter(Boolean), cut = stop === "length";
  // Algunos servidores (Ollama) no informan uso en streaming: se estima a 4 caracteres por token.
  if (!tokensIn) tokensIn = Math.ceil(JSON.stringify(messages).length / 4);
  if (!tokensOut) tokensOut = Math.ceil((text.length + found.reduce((s, c) => s + c.args.length, 0)) / 4);
  const parsed = cut ? [] : found.map((c) => { let args: unknown = null; try { args = c.args ? JSON.parse(c.args) : {}; } catch { /* la validación lo reportará */ } return { id: c.id, name: c.name, args }; });
  return { text, calls: parsed, tokensIn, tokensOut, stop: parsed.length ? "herramientas" : cut ? "limite" : stop === "content_filter" ? "rechazo" : "fin",
    raw: { role: "assistant", content: text || null, ...(parsed.length ? { tool_calls: found.map((c) => ({ ...c.extra, id: c.id, type: "function", function: { name: c.name, arguments: c.args || "{}" } })) } : {}) } };
}
export async function listModels(p: Provider): Promise<string[]> {
  if (p.kind === "anthropic") { const out: string[] = []; for await (const m of client(p).models.list()) out.push(m.id); return out; }
  const j = await api<{ data?: { id: string }[] }>(`${p.baseUrl}/models`, { headers: auth(p) });
  return (j.data ?? []).map((m) => m.id.replace(/^models\//, "")).sort();
}
/** Vectores de 768 dimensiones para memoria semántica; null si ningún proveedor los ofrece. */
export async function embed(ctx: Ctx, texts: string[]): Promise<string[] | null> {
  const [r] = await as(ctx, (tx) => tx`select * from nexus.ai_providers where enabled and embed_model <> '' and kind <> 'anthropic' order by is_default desc limit 1`);
  if (!r || !texts.length) return null;
  const p = shape(r);
  try {
    const j = await api<{ data: { embedding: number[] }[]; usage?: { prompt_tokens?: number } }>(`${p.baseUrl}/embeddings`, { method: "POST", headers: auth(p), json: { model: p.embedModel, input: texts, ...(p.kind === "ollama" ? {} : { dimensions: 768 }) }, timeout: 60_000 });
    if (j.data.some((d) => d.embedding.length !== 768)) throw new Error("dimensión distinta de 768");
    await as(ctx, (tx) => tx`insert into nexus.ai_usage (provider_id, model, tokens_in, tokens_out, cost, purpose) values (${p.id}, ${p.embedModel}, ${j.usage?.prompt_tokens ?? 0}, 0, 0, 'vectores')`);
    return j.data.map((d) => JSON.stringify(d.embedding));
  } catch (e) { await as(ctx, (tx) => tx`update nexus.ai_providers set last_error = ${`Vectores: ${(e as Error).message}`} where id = ${p.id}`); return null; }
}
