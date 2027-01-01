import { as, type Ctx, type Row, type Tx } from "../db";
import { embed } from "./providers";

const fts = (tx: Tx, q: string) => tx`to_tsquery('spanish', ${q.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2).slice(0, 12).map((w) => `${w}:*`).join(" | ") || "nada"})`;

export async function remember(ctx: Ctx, content: string, o: { agentId?: string | null; kind?: string; source?: string } = {}) {
  const v = await embed(ctx, [content]);
  const [r] = await as(ctx, (tx) => tx`insert into nexus.memories (content, agent_id, kind, source, embedding) values (${content}, ${o.agentId ?? null}, ${o.kind ?? "hecho"}, ${o.source ?? "usuario"}, ${v?.[0] ?? null}::vector) returning id, content`);
  return r as Row;
}
/** Memoria general más la propia del agente. Semántica si hay vectores; texto completo en español si no. */
export async function recall(ctx: Ctx, query: string, agentId?: string | null, limit = 8): Promise<Row[]> {
  const v = await embed(ctx, [query]);
  return as(ctx, async (tx) => {
    const own = tx`(agent_id is null or agent_id = ${agentId ?? null})`;
    const sem = v ? await tx`select id, content, kind, created_at from nexus.memories where ${own} and embedding is not null and embedding <=> ${v[0]!}::vector < 0.6 order by embedding <=> ${v[0]!}::vector limit ${limit}` : [];
    const txt = sem.length >= limit ? [] : await tx`select id, content, kind, created_at from nexus.memories where ${own} and to_tsvector('spanish', content) @@ ${fts(tx, query)} order by ts_rank(to_tsvector('spanish', content), ${fts(tx, query)}) desc, created_at desc limit ${limit}`;
    const seen = new Set<string>();
    return [...sem, ...txt].filter((r) => !seen.has(r.id) && seen.add(r.id)).slice(0, limit) as Row[];
  });
}
export function chunk(text: string, size = 1400) {
  const out: string[] = []; let cur = "";
  for (const p of text.split(/\n{2,}|(?<=[.!?])\s+/)) {
    if (cur && cur.length + p.length > size) { out.push(cur); cur = ""; }
    for (let i = 0; i < p.length; i += size) cur += (cur ? "\n" : "") + p.slice(i, i + size);
  }
  if (cur.trim()) out.push(cur);
  return out.slice(0, 400);
}
export async function indexDocument(ctx: Ctx, id: string, text: string) {
  const parts = chunk(text), vs: (string | null)[] = [];
  for (let i = 0; i < parts.length; i += 64) { const e = await embed(ctx, parts.slice(i, i + 64)); vs.push(...(e ?? parts.slice(i, i + 64).map(() => null))); }
  await as(ctx, async (tx) => {
    await tx`delete from nexus.doc_chunks where document_id = ${id}`;
    for (const [n, content] of parts.entries()) await tx`insert into nexus.doc_chunks (document_id, n, content, embedding) values (${id}, ${n}, ${content}, ${vs[n] ?? null}::vector)`;
  });
  return { chunks: parts.length, semantic: vs.some(Boolean) };
}
/** Busca en documentos y notas (base de conocimiento). */
export async function searchKnowledge(ctx: Ctx, query: string, limit = 6): Promise<{ title: string; text: string; kind: string }[]> {
  const v = await embed(ctx, [query]);
  return as(ctx, async (tx) => {
    const sem = v ? await tx`select d.name as title, c.content as text, 'documento' as kind from nexus.doc_chunks c join nexus.documents d on d.id = c.document_id where c.embedding is not null and c.embedding <=> ${v[0]!}::vector < 0.65 order by c.embedding <=> ${v[0]!}::vector limit ${limit}` : [];
    const docs = sem.length ? sem : await tx`select d.name as title, c.content as text, 'documento' as kind from nexus.doc_chunks c join nexus.documents d on d.id = c.document_id where to_tsvector('spanish', c.content) @@ ${fts(tx, query)} order by ts_rank(to_tsvector('spanish', c.content), ${fts(tx, query)}) desc limit ${limit}`;
    const notes = await tx`select title, left(body, 1200) as text, 'nota' as kind from nexus.notes where to_tsvector('spanish', title || ' ' || body) @@ ${fts(tx, query)} order by ts_rank(to_tsvector('spanish', title || ' ' || body), ${fts(tx, query)}) desc limit ${limit}`;
    return [...docs, ...notes].slice(0, limit) as never;
  });
}
