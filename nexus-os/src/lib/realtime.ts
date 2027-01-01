import { listenSql } from "./db";
type Fn = (table: string) => void;
type Hub = { subs: Map<string, Set<Fn>>; ready?: Promise<unknown> };
const g = globalThis as unknown as { __nexusRt?: Hub };
const hub: Hub = (g.__nexusRt ??= { subs: new Map() });
/** Una sola conexión LISTEN por proceso, compartida por todas las pestañas. */
export async function subscribe(userId: string, fn: Fn) {
  hub.ready ??= listenSql().listen("nexus", (m) => { try { const { u, t } = JSON.parse(m); hub.subs.get(u)?.forEach((f) => f(t)); } catch { /* mensaje ajeno */ } }).catch((e) => { hub.ready = undefined; throw e; });
  await hub.ready;
  const set = hub.subs.get(userId) ?? new Set(); set.add(fn); hub.subs.set(userId, set);
  return () => { set.delete(fn); if (!set.size) hub.subs.delete(userId); };
}
