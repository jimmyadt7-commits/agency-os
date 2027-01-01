import { route } from "@/lib/http";
import { subscribe } from "@/lib/realtime";
export const dynamic = "force-dynamic";
export const GET = route(async ({ user, req }) => {
  const enc = new TextEncoder(); let off = () => {}, beat: ReturnType<typeof setInterval>;
  return new Response(new ReadableStream({ async start(c) { const send = (s: string) => { try { c.enqueue(enc.encode(s)); } catch { close(); } }, close = () => { off(); clearInterval(beat); }; send(": hola\n\n"); beat = setInterval(() => send(": ok\n\n"), 25_000); off = await subscribe(user.id, (t) => send(`data: ${t}\n\n`)); req.signal.addEventListener("abort", () => { close(); try { c.close(); } catch { /* ya cerrado */ } }); }, cancel() { off(); clearInterval(beat); } }), { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
});
