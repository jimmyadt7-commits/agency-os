import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { open_, AppError } from "@/lib/http";
import { drain, tick } from "@/lib/worker";
export const maxDuration = 60;
/** Para despliegues sin proceso permanente: un programador externo llama cada minuto con el secreto. */
export const POST = open_(async ({ req }) => { const t = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""; if (!env.cronSecret || !safeEqual(t, env.cronSecret)) throw new AppError("No autorizado", 401); await tick(); return { jobs: await drain(25, 25_000) }; }, false);
