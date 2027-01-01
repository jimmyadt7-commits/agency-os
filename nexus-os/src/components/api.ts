"use client";
import useSWR, { mutate, type SWRConfiguration } from "swr";
import { useEffect } from "react";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export class ApiError extends Error { constructor(m: string, public status: number) { super(m); } }
export async function api<T = Row>(path: string, o: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { method: o.method ?? (o.body !== undefined || o.form ? "POST" : "GET"), headers: o.body !== undefined ? { "content-type": "application/json" } : undefined, body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined) }); }
  catch { throw new ApiError("Sin conexión con NEXUS. Revisa tu red e inténtalo de nuevo.", 0); }
  const j = await r.json().catch(() => null);
  if (r.status === 401 && !path.startsWith("/api/auth")) { location.href = "/login"; }
  if (!r.ok) throw new ApiError(j?.error ?? `Error ${r.status}`, r.status);
  return j as T;
}
export const useApi = <T = Row>(key: string | null, o?: SWRConfiguration) => useSWR<T, ApiError>(key, (k: string) => api<T>(k), { keepPreviousData: true, revalidateOnFocus: true, dedupingInterval: 1500, shouldRetryOnError: (e: ApiError) => e.status === 0 || e.status >= 500, ...o });
const QUIET = ["agent_logs", "messages", "device_metrics", "doc_chunks", "jobs", "ai_usage", "audit_log"];
const DEPS: Record<string, string[]> = {
  "/api/finance": ["transactions", "accounts", "categories", "debts", "budgets", "subscriptions", "recurring", "savings", "assets", "biz_docs"], "/api/business": ["clients", "deals", "projects", "biz_docs", "recurring", "followups", "transactions", "goals"], "/api/progress": ["xp_events", "rewards", "achievements"], "/api/notifications": ["notifications", "approvals"],
  "/api/agents": ["agents", "agent_tasks", "agent_logs"], "/api/approvals": ["approvals"], "/api/automations": ["automations", "automation_runs"], "/api/integrations": ["integrations"], "/api/devices": ["devices", "device_metrics"], "/api/conversations": ["conversations"], "/api/memories": ["memories"], "/api/documents": ["documents"], "/api/providers": ["ai_providers", "ai_usage"], "/api/backups": ["backups"], "/api/routines": ["routine_logs"],
};
const pending = new Set<string>(); let timer: ReturnType<typeof setTimeout> | undefined;
export function touch(...tables: string[]) {
  tables.forEach((t) => pending.add(t)); if (timer) return;
  timer = setTimeout(() => { const ts = [...pending]; pending.clear(); timer = undefined;
    void mutate((k) => typeof k === "string" && ts.some((t) => k.startsWith(`/api/data/${t}`) || (k.startsWith("/api/dashboard") && !QUIET.includes(t)) || Object.entries(DEPS).some(([p, d]) => k.startsWith(p) && d.includes(t)))); }, 180);
}
/** Tiempo real por SSE; si se corta, EventSource reconecta y al volver se revalida todo. */
export function useRealtime() {
  useEffect(() => { let es: EventSource | undefined, lost = false; const open = () => { es = new EventSource("/api/stream"); es.onmessage = (e) => touch(e.data); es.onerror = () => { lost = true; }; es.onopen = () => { if (lost) { lost = false; void mutate(() => true); } }; }; open(); return () => es?.close(); }, []);
}
