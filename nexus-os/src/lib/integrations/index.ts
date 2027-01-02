import { count } from "../money";
import { as, audit, type Ctx, type Row } from "../db";
import { openJson, sealJson } from "../crypto";
import { AppError } from "../errors";
import { api } from "../net";
import { env } from "../env";
import { addDays, today, toUtc } from "../time";
import { INTEGRATIONS, integration, type Def } from "./catalog";

type C = Record<string, string>;
type Api = { test: (c: C) => Promise<string>; sync?: (ctx: Ctx, c: C) => Promise<{ count: number; data?: unknown }>; actions?: Record<string, (c: C, a: Row, ctx: Ctx) => Promise<string>> };
const aad = (ctx: Ctx, slug: string) => `integracion:${ctx.userId}:${slug}`;
/** Base de cada API; sólo el servidor puede redirigirla (pruebas) con NEXUS_UPSTREAM_<SLUG>. */
const up = (slug: string, def: string) => process.env[`NEXUS_UPSTREAM_${slug.toUpperCase()}`] || def;
const bearer = (t?: string) => ({ authorization: `Bearer ${t}` });
const trim = (u = "") => { const x = u.trim().replace(/\/+$/, ""); if (!/^https?:\/\//.test(x)) throw new AppError("La dirección debe empezar con http:// o https://"); return x; };
const google = (p: string) => up("google", "https://www.googleapis.com") + p;
const gmailApi = (p: string) => up("google", "https://gmail.googleapis.com") + p;
const peopleApi = (p: string) => up("google", "https://people.googleapis.com") + p;
const who = async (c: C) => (await api(google("/oauth2/v2/userinfo"), { headers: bearer(c.access_token) })).email as string;
const header = (m: Row, n: string) => (m.payload?.headers as Row[])?.find((h) => h.name.toLowerCase() === n)?.value ?? "";

const APIS: Record<string, Api> = {
  gmail: {
    test: who,
    sync: async (ctx, c) => {
      const l = await api(gmailApi(`/gmail/v1/users/me/messages?maxResults=30&q=${encodeURIComponent("in:inbox newer_than:14d -category:promotions -category:social")}`), { headers: bearer(c.access_token) });
      const ms = await Promise.all(((l.messages ?? []) as Row[]).map((m) => api(gmailApi(`/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`), { headers: bearer(c.access_token) })));
      await as(ctx, async (tx) => {
        for (const m of ms) await tx`insert into nexus.emails (external_id, sender, subject, snippet, received_at, unread, important) values (${m.id}, ${header(m, "from").replace(/\s*<.*>/, "").replace(/"/g, "") || "Desconocido"}, ${header(m, "subject") || "(sin asunto)"}, ${m.snippet ?? ""}, ${new Date(Number(m.internalDate)).toISOString()}, ${m.labelIds?.includes("UNREAD") ?? false}, ${m.labelIds?.includes("IMPORTANT") ?? false})
          on conflict (user_id, is_demo, external_id) do update set unread = excluded.unread, important = excluded.important`;
      });
      return { count: ms.length };
    },
    actions: { enviar: async (c, a) => {
      const enc = (s: string) => `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`;
      const raw = Buffer.from(`To: ${String(a.para).replace(/[\r\n]/g, "")}\r\nSubject: ${enc(a.asunto)}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(a.cuerpo).toString("base64")}`).toString("base64url");
      await api(gmailApi("/gmail/v1/users/me/messages/send"), { method: "POST", headers: bearer(c.access_token), json: { raw } });
      return `Correo enviado a ${a.para}.`;
    } },
  },
  google_calendar: {
    test: who,
    sync: async (ctx, c) => {
      const q = new URLSearchParams({ timeMin: toUtc(addDays(today(), -7)).toISOString(), timeMax: toUtc(addDays(today(), 60)).toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" });
      const r = await api(google(`/calendar/v3/calendars/primary/events?${q}`), { headers: bearer(c.access_token) }), xs = ((r.items ?? []) as Row[]).filter((e) => e.status !== "cancelled" && (e.start?.dateTime || e.start?.date));
      await as(ctx, async (tx) => {
        await tx`delete from nexus.events where source = 'google' and starts_at >= ${q.get("timeMin")!} and not (external_id = any(${xs.map((e) => e.id as string)}))`;
        for (const e of xs) {
          const all = !e.start.dateTime, s = all ? toUtc(e.start.date) : new Date(e.start.dateTime), f = all ? new Date(toUtc(e.end.date).getTime() - 60e3) : new Date(e.end.dateTime);
          await tx`insert into nexus.events (title, description, location, starts_at, ends_at, all_day, source, external_id) values (${e.summary ?? "(sin título)"}, ${e.description ?? null}, ${e.location ?? null}, ${s}, ${f < s ? s : f}, ${all}, 'google', ${e.id})
            on conflict (user_id, is_demo, source, external_id) where external_id is not null do update set title = excluded.title, description = excluded.description, location = excluded.location, starts_at = excluded.starts_at, ends_at = excluded.ends_at, all_day = excluded.all_day`;
        }
      });
      return { count: xs.length };
    },
  },
  google_drive: { test: who, sync: async (_x, c) => { const r = await api(google("/drive/v3/files?pageSize=30&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)".replace(/ /g, "%20")), { headers: bearer(c.access_token) }); return { count: r.files.length, data: (r.files as Row[]).map((f) => ({ title: f.name, url: f.webViewLink, at: f.modifiedTime })) }; } },
  google_contacts: { test: who, sync: async (_x, c) => { const r = await api(peopleApi("/v1/people/me/connections?pageSize=200&personFields=names,emailAddresses,phoneNumbers"), { headers: bearer(c.access_token) }); const xs = (r.connections ?? []) as Row[]; return { count: xs.length, data: xs.map((p) => ({ title: p.names?.[0]?.displayName ?? "Sin nombre", detail: p.phoneNumbers?.[0]?.value ?? p.emailAddresses?.[0]?.value ?? "" })) }; } },
  notion: {
    test: async (c) => { const r = await api(`${up("notion", "https://api.notion.com")}/v1/users/me`, { headers: { ...bearer(c.token), "notion-version": "2022-06-28" } }); return r.bot?.workspace_name ?? r.name; },
    sync: async (_x, c) => { const r = await api(`${up("notion", "https://api.notion.com")}/v1/search`, { method: "POST", headers: { ...bearer(c.token), "notion-version": "2022-06-28" }, json: { page_size: 50, sort: { direction: "descending", timestamp: "last_edited_time" } } });
      return { count: r.results.length, data: (r.results as Row[]).map((p) => ({ title: p.title?.[0]?.plain_text ?? (Object.values(p.properties ?? {}) as Row[]).find((x) => x.type === "title")?.title?.[0]?.plain_text ?? "Sin título", url: p.url, at: p.last_edited_time })) }; },
  },
  github: {
    test: async (c) => (await api(`${up("github", "https://api.github.com")}/user`, { headers: { ...bearer(c.token), "user-agent": "personal-dashboard" } })).login,
    sync: async (_x, c) => { const r = await api<Row[]>(`${up("github", "https://api.github.com")}/user/repos?sort=pushed&per_page=30`, { headers: { ...bearer(c.token), "user-agent": "personal-dashboard" } }); return { count: r.length, data: r.map((x) => ({ title: x.full_name, url: x.html_url, detail: `${x.open_issues_count} incidencias abiertas`, at: x.pushed_at })) }; },
  },
  spotify: { test: async (c) => { const r = await api(`${up("spotify", "https://api.spotify.com")}/v1/me`, { headers: bearer(c.access_token) }); return r.display_name || r.id; } },
  telegram: {
    test: async (c) => `@${(await api(`${up("telegram", "https://api.telegram.org")}/bot${c.token}/getMe`)).result.username}`,
    actions: { enviar: async (c, a) => { await api(`${up("telegram", "https://api.telegram.org")}/bot${c.token}/sendMessage`, { method: "POST", json: { chat_id: c.chat_id, text: a.mensaje } }); return "Mensaje enviado por Telegram."; } },
  },
  whatsapp: {
    test: async (c) => { const r = await api(`${up("whatsapp", "https://graph.facebook.com")}/v23.0/${encodeURIComponent(c.phone_id!)}?fields=display_phone_number,verified_name`, { headers: bearer(c.token) }); return `${r.verified_name ?? ""} ${r.display_phone_number ?? ""}`.trim(); },
    actions: { enviar: async (c, a) => { await api(`${up("whatsapp", "https://graph.facebook.com")}/v23.0/${encodeURIComponent(c.phone_id!)}/messages`, { method: "POST", headers: bearer(c.token), json: { messaging_product: "whatsapp", to: String(a.telefono).replace("+", ""), type: "text", text: { body: a.mensaje } } }); return `WhatsApp enviado a ${a.telefono}.`; } },
  },
  n8n: {
    test: async (c) => { const r = await api(`${trim(c.url)}/api/v1/workflows?limit=100`, { headers: { "x-n8n-api-key": c.token! } }); return `${r.data.length} flujo(s)`; },
    sync: async (_x, c) => { const r = await api(`${trim(c.url)}/api/v1/workflows?limit=100`, { headers: { "x-n8n-api-key": c.token! } }); return { count: r.data.length, data: (r.data as Row[]).map((w) => ({ title: w.name, url: `${trim(c.url)}/workflow/${w.id}`, detail: w.active ? "Activo" : "Inactivo", at: w.updatedAt })) }; },
    actions: { webhook: async (c, a) => { const r = await api(`${trim(c.url)}/webhook/${String(a.ruta).replace(/^\/+/, "")}`, { method: "POST", json: a.datos ?? {}, timeout: 60_000 }); return `n8n respondió: ${typeof r === "string" ? r.slice(0, 1000) : JSON.stringify(r).slice(0, 1000)}`; } },
  },
  cloudflare: {
    test: async (c) => { const r = await api(`${up("cloudflare", "https://api.cloudflare.com")}/client/v4/accounts`, { headers: bearer(c.token) }); if (!r.result?.length) throw new AppError("El token es válido pero no tiene acceso a ninguna cuenta"); return r.result[0].name; },
    sync: async (_x, c) => { const b = up("cloudflare", "https://api.cloudflare.com"), a = await api(`${b}/client/v4/accounts`, { headers: bearer(c.token) }); const r = await api(`${b}/client/v4/accounts/${a.result[0].id}/workers/scripts`, { headers: bearer(c.token) }); return { count: r.result.length, data: (r.result as Row[]).map((w) => ({ title: w.id, detail: "Worker", at: w.modified_on })) }; },
  },
  supabase: {
    test: async (c) => `${(await api<Row[]>(`${up("supabase", "https://api.supabase.com")}/v1/projects`, { headers: bearer(c.token) })).length} proyecto(s)`,
    sync: async (_x, c) => { const r = await api<Row[]>(`${up("supabase", "https://api.supabase.com")}/v1/projects`, { headers: bearer(c.token) }); return { count: r.length, data: r.map((p) => ({ title: p.name, url: `https://supabase.com/dashboard/project/${p.id}`, detail: `${p.status} · ${p.region}`, at: p.created_at })) }; },
  },
  comfyui: { test: async (c) => { const r = await api(`${trim(c.url)}/system_stats`); return `ComfyUI ${r.system?.comfyui_version ?? ""} · ${r.devices?.[0]?.name ?? "CPU"}`.trim(); } },
  elevenlabs: {
    test: async (c) => `${((await api(`${up("elevenlabs", "https://api.elevenlabs.io")}/v1/voices`, { headers: { "xi-api-key": c.token! } })).voices as Row[]).length} voces`,
    sync: async (_x, c) => { const r = await api(`${up("elevenlabs", "https://api.elevenlabs.io")}/v1/voices`, { headers: { "xi-api-key": c.token! } }); return { count: r.voices.length, data: (r.voices as Row[]).map((v) => ({ id: v.voice_id, title: v.name, detail: [v.labels?.language, v.labels?.accent, v.labels?.gender].filter(Boolean).join(" · ") })) }; },
  },
  metricool: (() => {
    const get = (c: C) => api<Row[]>(`${up("metricool", "https://app.metricool.com")}/api/admin/simpleProfiles?userId=${encodeURIComponent(c.user_id!)}`, { headers: { "x-mc-auth": c.token! } });
    return { test: async (c: C) => count((await get(c)).length, "marca"), sync: async (_x: Ctx, c: C) => { const r = await get(c); return { count: r.length, data: r.map((b) => ({ title: b.label ?? b.title ?? String(b.id), url: b.url, detail: ["instagram", "facebook", "tiktok", "linkedinCompany", "twitter", "youtube"].filter((k) => b[k]).join(", ") })) }; } };
  })(),
  agency_os: (() => {
    const names = (c: C) => { const t = (c.tables ?? "").split(",").map((x) => x.trim()).filter(Boolean); if (!t.length || t.some((x) => !/^\w+$/.test(x))) throw new AppError("Escribe los nombres de las tablas separados por comas"); return t; };
    const read = (c: C, t: string, n: number) => api<Row[]>(`${trim(c.url)}/rest/v1/${t}?select=*&limit=${n}`, { method: "GET", headers: { apikey: c.token!, ...(c.token!.startsWith("sb_") ? {} : bearer(c.token)) } });
    return { test: async (c: C) => { for (const t of names(c)) await read(c, t, 1); return `${names(c).length} tabla(s), sólo lectura`; },
      sync: async (_x: Ctx, c: C) => { const tables = await Promise.all(names(c).map(async (t) => ({ table: t, rows: await read(c, t, 200) }))); return { count: tables.reduce((s, t) => s + t.rows.length, 0), data: tables.flatMap((t) => t.rows.map((r) => ({ title: String(r.name ?? r.nombre ?? r.title ?? r.titulo ?? r.id ?? "registro"), detail: [t.table, r.status ?? r.estado].filter(Boolean).join(" · "), at: r.updated_at ?? r.created_at }))) }; } };
  })(),
  busqueda: (() => {
    const find = async (c: C, q: string): Promise<Row[]> => {
      if (c.provider === "searxng") return ((await api(`${trim(c.url)}/search?format=json&language=es&q=${encodeURIComponent(q)}`)).results as Row[]).slice(0, 8).map((r) => ({ title: r.title, url: r.url, text: r.content }));
      if (c.provider === "tavily") return ((await api(`${up("tavily", "https://api.tavily.com")}/search`, { method: "POST", headers: bearer(c.token), json: { query: q, max_results: 8 } })).results as Row[]).map((r) => ({ title: r.title, url: r.url, text: r.content }));
      if (c.provider === "firecrawl") { const r = await api(`${up("firecrawl", "https://api.firecrawl.dev")}/v2/search`, { method: "POST", headers: bearer(c.token), json: { query: q, limit: 8 }, timeout: 45_000 }); return ((r.data?.web ?? r.data ?? []) as Row[]).map((x) => ({ title: x.title, url: x.url, text: x.description })); }
      throw new AppError("Elige un servicio de búsqueda");
    };
    return { test: async (c: C) => `${c.provider}: ${(await find(c, "Guatemala")).length} resultados de prueba`, actions: { buscar: async (c: C, a: Row) => (await find(c, a.consulta)).map((r) => `**[${r.title}](${r.url})**\n${String(r.text ?? "").slice(0, 500)}`).join("\n\n") || "Sin resultados." } };
  })(),
};

// ───────── Estado y credenciales ─────────
export async function listIntegrations(ctx: Ctx) {
  const rows = await as(ctx, (tx) => tx`select slug, status, config, identity, scopes, last_test, last_sync, last_error, secret is not null as saved from nexus.integrations`) as Row[];
  return INTEGRATIONS.map((d) => {
    const r = rows.find((x) => x.slug === d.slug);
    return { ...d, status: (r?.status ?? "requiere_configuracion") as string, config: (r?.config ?? {}) as Row, identity: (r?.identity ?? null) as string | null, granted: (r?.scopes ?? []) as string[], last_test: r?.last_test as string | null, last_sync: r?.last_sync as string | null, last_error: r?.last_error as string | null, saved: !!r?.saved };
  });
}
async function load(ctx: Ctx, slug: string): Promise<{ row: Row; cfg: C }> {
  const [row] = await as(ctx, (tx) => tx`select * from nexus.integrations where slug = ${slug}`);
  const d = integration(slug);
  if (!d) throw new AppError("Integración desconocida", 404);
  if (!row) throw new AppError(`${d.name} requiere configuración.`);
  const { data: _d, ...pub } = row.config;
  return { row, cfg: { ...pub, ...(row.secret ? openJson(row.secret, aad(ctx, slug)) : {}) } };
}
export async function saveConfig(ctx: Ctx, slug: string, input: C) {
  const d = integration(slug);
  if (!d) throw new AppError("Integración desconocida", 404);
  const old = await load(ctx, slug).then((x) => x.cfg, () => ({}) as C), pub: C = {}, sec: C = {};
  for (const k of ["access_token", "refresh_token", "expires_at"]) if (old[k]) sec[k] = old[k];
  for (const f of d.fields) {
    const v = (input[f.key] ?? "").trim() || old[f.key] || "";
    if (!v && !f.optional) throw new AppError(`Falta: ${f.label}`);
    if (v.length > 4000) throw new AppError(`${f.label} es demasiado largo`);
    if (v) (f.secret ? sec : pub)[f.key] = v;
  }
  await as(ctx, (tx) => tx`insert into nexus.integrations (slug, status, config, secret) values (${slug}, 'desconectado', ${tx.json(pub)}, ${sealJson(sec, aad(ctx, slug))})
    on conflict (user_id, slug) do update set config = excluded.config, secret = excluded.secret, status = 'desconectado', last_error = null`);
  await audit(ctx, "configurar", "integrations", slug);
}
async function fresh(ctx: Ctx, slug: string, cfg: C): Promise<C> {
  const d = integration(slug)!;
  if (d.auth === "token") return cfg;
  if (!cfg.refresh_token && !cfg.access_token) throw new AppError(`Autoriza ${d.name} con tu cuenta para continuar.`);
  if (Number(cfg.expires_at ?? 0) > Date.now() + 60_000) return cfg;
  return storeTokens(ctx, slug, cfg, await tokenRequest(d, cfg, { grant_type: "refresh_token", refresh_token: cfg.refresh_token! }));
}
async function storeTokens(ctx: Ctx, slug: string, cfg: C, t: Row): Promise<C> {
  const next: C = { ...cfg, access_token: t.access_token, refresh_token: t.refresh_token ?? cfg.refresh_token, expires_at: String(Date.now() + (t.expires_in ?? 3600) * 1000) };
  const sec = Object.fromEntries(["client_secret", "access_token", "refresh_token", "expires_at"].filter((k) => next[k]).map((k) => [k, next[k]!]));
  await as(ctx, (tx) => tx`update nexus.integrations set secret = ${sealJson(sec, aad(ctx, slug))}, scopes = ${t.scope ? String(t.scope).split(" ") : tx`scopes`} where slug = ${slug}`);
  return next;
}
const tokenUrl = (d: Def) => (d.auth === "google" ? `${up("google", "https://oauth2.googleapis.com")}/token` : `${up("spotify", "https://accounts.spotify.com")}/api/token`);
const tokenRequest = (d: Def, cfg: C, body: C) => api(tokenUrl(d), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...(d.auth === "spotify" ? { authorization: `Basic ${Buffer.from(`${cfg.client_id}:${cfg.client_secret}`).toString("base64")}` } : {}) }, body: new URLSearchParams({ ...body, ...(d.auth === "google" ? { client_id: cfg.client_id!, client_secret: cfg.client_secret! } : {}) }).toString() });
export const redirectUri = () => `${env.appUrl}/api/integrations/callback`;
export async function authorizeUrl(ctx: Ctx, slug: string, state: string, challenge: string) {
  const d = integration(slug);
  if (!d || d.auth === "token") throw new AppError("Esta integración no usa OAuth");
  let cfg = await load(ctx, slug).then((x) => x.cfg, () => null);
  if (!cfg?.client_id && d.auth === "google") { // reutiliza las credenciales de otra integración de Google
    for (const o of INTEGRATIONS.filter((x) => x.auth === "google" && x.slug !== slug)) { const c = await load(ctx, o.slug).then((x) => x.cfg, () => null); if (c?.client_secret) { await saveConfig(ctx, slug, { client_id: c.client_id!, client_secret: c.client_secret }); cfg = c; break; } }
  }
  if (!cfg?.client_id) throw new AppError("Primero guarda el Client ID y el Client secret.");
  const google = d.auth === "google";
  return `${google ? "https://accounts.google.com/o/oauth2/v2/auth" : "https://accounts.spotify.com/authorize"}?${new URLSearchParams({ client_id: cfg.client_id, redirect_uri: redirectUri(), response_type: "code", state, code_challenge: challenge, code_challenge_method: "S256", scope: [...(google ? ["openid", "email"] : []), ...d.scopes!].join(" "), ...(google ? { access_type: "offline", prompt: "consent" } : {}) })}`;
}
export async function finishOauth(ctx: Ctx, slug: string, code: string, verifier: string) {
  const { cfg } = await load(ctx, slug);
  await storeTokens(ctx, slug, cfg, await tokenRequest(integration(slug)!, cfg, { grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier }));
  return testIntegration(ctx, slug);
}
/** El estado «conectado» sólo se asigna tras una respuesta real del servicio. */
export async function testIntegration(ctx: Ctx, slug: string) {
  const { cfg } = await load(ctx, slug);
  try {
    const identity = await APIS[slug]!.test(await fresh(ctx, slug, cfg));
    await as(ctx, (tx) => tx`update nexus.integrations set status = 'conectado', identity = ${identity ?? "Cuenta verificada"}, last_test = now(), last_error = null where slug = ${slug}`);
    return { ok: true, identity };
  } catch (e) {
    const msg = e instanceof AppError ? e.message : "Respuesta inesperada del servicio";
    await as(ctx, (tx) => tx`update nexus.integrations set status = 'error', last_test = now(), last_error = ${msg} where slug = ${slug}`);
    return { ok: false, error: msg };
  }
}
export async function syncIntegration(ctx0: Ctx, slug: string) {
  const ctx = { ...ctx0, demo: false }, f = APIS[slug]?.sync; // lo sincronizado siempre es real
  if (!f) throw new AppError("Esta integración no sincroniza datos");
  const { row, cfg } = await load(ctx, slug);
  try {
    const r = await f(ctx, await fresh(ctx, slug, cfg));
    await as(ctx, (tx) => tx`update nexus.integrations set status = 'conectado', last_sync = now(), last_error = null, config = ${tx.json({ ...row.config, ...(r.data ? { data: r.data } : {}) } as never)} where slug = ${slug}`);
    return { count: r.count };
  } catch (e) {
    const msg = e instanceof AppError ? e.message : "No se pudo interpretar la respuesta del servicio";
    await as(ctx, (tx) => tx`update nexus.integrations set status = 'error', last_error = ${msg} where slug = ${slug}`);
    throw new AppError(msg, 502);
  }
}
export async function disconnect(ctx: Ctx, slug: string) {
  const { cfg } = await load(ctx, slug), d = integration(slug)!;
  if (d.auth === "google" && (cfg.refresh_token || cfg.access_token)) await fetch(`${up("google", "https://oauth2.googleapis.com")}/revoke?token=${encodeURIComponent(cfg.refresh_token || cfg.access_token!)}`, { method: "POST", signal: AbortSignal.timeout(8000) }).catch(() => {});
  await as(ctx, (tx) => tx`delete from nexus.integrations where slug = ${slug}`);
  await audit(ctx, "desconectar", "integrations", slug);
}
export const connected = async (ctx: Ctx, slug: string) => !!(await as(ctx, (tx) => tx`select 1 from nexus.integrations where slug = ${slug} and status = 'conectado'`))[0];
export async function runAction(ctx: Ctx, slug: string, action: string, args: Row) {
  const f = APIS[slug]?.actions?.[action];
  if (!f) throw new AppError("Acción no disponible");
  if (ctx.demo && action !== "buscar") throw new AppError("En el espacio de demostración no se ejecutan acciones externas.");
  if (!(await connected(ctx, slug))) throw new AppError(`${integration(slug)!.name} no está conectado.`);
  return f(await fresh(ctx, slug, (await load(ctx, slug)).cfg), args, ctx);
}
/** Acceso directo a la API de Spotify para el reproductor. */
export async function spotify(ctx: Ctx, path: string, method = "GET") {
  const c = await fresh(ctx, "spotify", (await load(ctx, "spotify")).cfg);
  return api(`${up("spotify", "https://api.spotify.com")}/v1/me/player${path}`, { method, headers: bearer(c.access_token) });
}
export const elevenKey = async (ctx: Ctx) => (await load(ctx, "elevenlabs")).cfg.token!;
