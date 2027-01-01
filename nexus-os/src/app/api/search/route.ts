import * as data from "@/lib/data";
import { entity, type EntityKey } from "@/lib/entities";
import { as } from "@/lib/db";
import { route } from "@/lib/http";
const IN: EntityKey[] = ["tasks", "events", "notes", "goals", "clients", "deals", "projects", "biz_docs", "transactions", "debts", "habits", "learning", "followups", "subscriptions"];
export const GET = route(async ({ ctx, q }) => {
  const s = (q.get("q") ?? "").trim().slice(0, 100); if (s.length < 2) return [];
  const hits = (await Promise.all(IN.map(async (k) => (await data.list(ctx, k, { q: s, limit: 5 })).map((r) => ({ id: r.id, kind: entity(k).one, title: String(r[entity(k).title] ?? ""), href: entity(k).href })))) ).flat();
  const like = `%${s.replace(/[%_\\]/g, "\\$&")}%`, more = await as(ctx, async (tx) => [...(await tx`select id, title from nexus.conversations where title ilike ${like} limit 4`).map((c) => ({ id: c.id, kind: "conversación", title: c.title, href: `/nexus?c=${c.id}` })), ...(await tx`select id, name from nexus.documents where name ilike ${like} limit 4`).map((d) => ({ id: d.id, kind: "documento", title: d.name, href: "/notas?t=documentos" }))]);
  return [...hits, ...more].slice(0, 30);
});
