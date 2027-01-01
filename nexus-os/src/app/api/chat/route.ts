import { z } from "zod";
import { as, type Row } from "@/lib/db";
import { route, AppError } from "@/lib/http";
import { agentBySlug, runAgent, type Attachment } from "@/lib/ai/engine";
import { allow } from "@/lib/auth";
export const maxDuration = 300;
const Body = z.object({ text: z.string().trim().min(1).max(20_000), conversationId: z.uuid().nullish(), agent: z.string().max(40).default("nexus"), documents: z.array(z.uuid()).max(8).default([]), images: z.array(z.object({ name: z.string().max(200), mime: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]), data: z.string().max(7_000_000) })).max(4).default([]) });
export const POST = route(async ({ ctx, body, user, req }) => {
  const b = await body(Body);
  if (!(await allow(`chat:${user.id}`, 60, 5))) throw new AppError("Vas muy rápido. Espera un momento.", 429);
  const agent = await agentBySlug(ctx, b.agent);
  if (agent.status === "detenido") throw new AppError(`${agent.name} está detenido. Inícialo en el centro de agentes.`, 409);
  const { conv, history, docs } = await as(ctx, async (tx) => {
    let conv: Row | undefined;
    if (b.conversationId) { [conv] = await tx`select * from nexus.conversations where id = ${b.conversationId}`; if (!conv) throw new AppError("Conversación no encontrada", 404); }
    else [conv] = await tx`insert into nexus.conversations (title, agent_id) values (${b.text.replace(/\s+/g, " ").slice(0, 60)}, ${agent.id}) returning *`;
    const history = (await tx`select role, content, steps from nexus.messages where conversation_id = ${conv!.id} and content <> '' order by created_at desc limit 24`).reverse();
    const docs = b.documents.length ? await tx`select id, name, mime, content from nexus.documents where id = any(${b.documents})` : [];
    const attachments = [...docs.map((d) => ({ id: d.id, name: d.name, mime: d.mime })), ...b.images.map((i) => ({ name: i.name, mime: i.mime }))];
    await tx`insert into nexus.messages (conversation_id, role, content, attachments) values (${conv!.id}, 'user', ${b.text}, ${tx.json(attachments as never)})`; await tx`update nexus.conversations set updated_at = now() where id = ${conv!.id}`;
    return { conv: conv!, history, docs };
  });
  while (history.length && history[0]!.role !== "user") history.shift();
  // Si la conversación ya leyó contenido externo, el turno sigue considerándose contaminado.
  const EXTERNAL = ["investigar_web", "leer_pagina", "resumir_correos", "buscar_conocimiento"], tainted = docs.length > 0 || history.some((m) => (m.steps as Row[]).some((s) => EXTERNAL.includes(s.tool)));
  const attachments: Attachment[] = [...docs.map((d) => ({ name: d.name, mime: d.mime, text: String(d.content).slice(0, 120_000) })), ...b.images.map((i) => ({ name: i.name, mime: i.mime, image: { mime: i.mime, data: i.data } }))];
  const enc = new TextEncoder(), stop = new AbortController(); req.signal.addEventListener("abort", () => stop.abort());
  return new Response(new ReadableStream({
    async start(c) {
      const send = (e: object) => { try { c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); } catch { /* cliente desconectado */ } };
      send({ type: "conversacion", id: conv.id, title: conv.title });
      let partial = "";
      try {
        const r = await runAgent({ ctx, agent, text: b.text, history: history.map((m) => ({ role: m.role, content: m.content })), attachments, signal: stop.signal, memory: user.settings.memory, rt: { tainted: tainted || attachments.length > 0 }, on: (e) => { if (e.type === "texto") partial += e.delta; send(e); } });
        const [m] = await as(ctx, (tx) => tx`insert into nexus.messages (conversation_id, role, content, steps, engine, tokens_in, tokens_out, cost) values (${conv.id}, 'assistant', ${r.text}, ${tx.json(r.steps as never)}, ${r.engine}, ${r.tokensIn}, ${r.tokensOut}, ${r.cost}) returning id`);
        await as(ctx, (tx) => tx`update nexus.agents set last_active = now() where id = ${agent.id}`);
        send({ type: "fin", id: m!.id, engine: r.engine, cost: r.cost, tokensIn: r.tokensIn, tokensOut: r.tokensOut });
      } catch (e) {
        if (!stop.signal.aborted && !(e instanceof AppError)) console.error("[chat]", e);
        const msg = stop.signal.aborted ? "Detenido." : e instanceof AppError ? e.message : "No pude completar la respuesta.";
        await as(ctx, (tx) => tx`insert into nexus.messages (conversation_id, role, content, engine) values (${conv.id}, 'assistant', ${`${partial}\n\n_${msg}_`.trim()}, 'error')`).catch(() => {});
        send({ type: "error", message: msg });
      }
      try { c.close(); } catch { /* ya cerrado */ }
    }, cancel() { stop.abort(); },
  }), { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
});
