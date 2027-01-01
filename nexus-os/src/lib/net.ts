// Peticiones salientes con límite de tiempo, tamaño y protección SSRF para direcciones que no configuró el usuario.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "./errors";

export function isPrivate(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) { const r = v.slice(7); return isIP(r) === 4 ? isPrivate(r) : true; }
  if (isIP(v) === 6) return v === "::1" || v === "::" || /^(fc|fd|fe[89ab]|ff|64:ff9b|2002|2001:0?:)/.test(v);
  const [a = 0, b = 0] = v.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}
export async function assertPublic(raw: string) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new AppError("Sólo se permiten direcciones http(s)");
  if (u.username || u.password) throw new AppError("La dirección no puede llevar credenciales");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => { throw new AppError(`No se pudo resolver ${host}`); })).map((x) => x.address);
  if (ips.some(isPrivate)) throw new AppError("Dirección interna bloqueada por seguridad");
  return u;
}
async function readLimited(res: Response, max: number) {
  const chunks: Uint8Array[] = []; let n = 0;
  if (res.body) for await (const c of res.body as unknown as AsyncIterable<Uint8Array>) { n += c.length; if (n > max) throw new AppError("La respuesta es demasiado grande"); chunks.push(c); }
  return Buffer.concat(chunks);
}
/** Descarga pública: valida cada redirección. */
export async function fetchPublic(url: string, init: RequestInit = {}, max = 2_000_000) {
  let u = await assertPublic(url);
  for (let i = 0; i < 5; i++) {
    const res = await fetch(u, { ...init, redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { "user-agent": "Mozilla/5.0 (compatible; PersonalReader/1.0)", ...(init.headers as Record<string, string>) } });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) { u = await assertPublic(new URL(loc, u).href); continue; }
    return { status: res.status, type: res.headers.get("content-type") ?? "", body: await readLimited(res, max), url: u.href };
  }
  throw new AppError("Demasiadas redirecciones");
}
/** API JSON de un servicio configurado por el usuario. Los errores nunca incluyen el secreto. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(url: string, init: RequestInit & { json?: unknown; timeout?: number } = {}): Promise<T> {
  const { json, timeout = 20_000, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeout), headers: { accept: "application/json", ...(json !== undefined ? { "content-type": "application/json" } : {}), ...(rest.headers as Record<string, string>) }, body: json !== undefined ? JSON.stringify(json) : rest.body });
  } catch (e) {
    const host = new URL(url).host;
    throw new AppError((e as Error).name === "TimeoutError" ? `${host} no respondió a tiempo` : `No se pudo conectar con ${host}`, 502);
  }
  const text = await res.text();
  let data: unknown = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* no es JSON */ }
  if (!res.ok) {
    const d = data as { error?: { message?: string } | string; message?: string; detail?: string; description?: string; errors?: { message?: string }[] } | null;
    const msg = (typeof d === "object" && d && (typeof d.error === "object" ? d.error?.message : d.error || d.message || d.description || d.errors?.[0]?.message || (typeof d.detail === "string" ? d.detail : ""))) || "";
    throw new AppError(`${new URL(url).host} respondió ${res.status}${msg ? `: ${String(msg).slice(0, 300)}` : ""}`, 502);
  }
  return data as T;
}
export const htmlToText = (h: string) => h.replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|li|h[1-6]|tr|section|article)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
