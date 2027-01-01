import { z } from "zod";
import { connected, elevenKey } from "@/lib/integrations";
import { allow } from "@/lib/auth";
import { route, AppError } from "@/lib/http";
export const POST = route(async ({ ctx, body, user }) => {
  const b = await body(z.object({ text: z.string().min(1).max(2500) })), v = user.settings.voice;
  if (v.engine !== "elevenlabs" || !/^\w{5,40}$/.test(v.voiceId)) throw new AppError("Elige una voz de ElevenLabs en Ajustes"); if (!(await connected(ctx, "elevenlabs"))) throw new AppError("ElevenLabs no está conectado"); if (!(await allow(`voz:${user.id}`, 30, 10))) throw new AppError("Demasiadas solicitudes de voz", 429);
  const r = await fetch(`${process.env.NEXUS_UPSTREAM_ELEVENLABS || "https://api.elevenlabs.io"}/v1/text-to-speech/${v.voiceId}?output_format=mp3_44100_128`, { method: "POST", headers: { "xi-api-key": await elevenKey(ctx), "content-type": "application/json" }, body: JSON.stringify({ text: b.text, model_id: "eleven_flash_v2_5" }), signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) throw new AppError(`ElevenLabs respondió ${r?.status ?? "sin conexión"}`, 502); return new Response(r.body, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
});
