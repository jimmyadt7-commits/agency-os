import { z } from "zod";
export const Settings = z.object({
  demo: z.boolean().default(false),
  usdRate: z.number().positive().max(100).default(7.7),
  usdRateAt: z.string().nullable().default(null),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7950FF"),
  background: z.enum(["aurora", "orbita", "reticula", "minimo"]).default("aurora"),
  motion: z.enum(["completo", "reducido"]).default("completo"),
  performance: z.boolean().default(false),
  collapsed: z.boolean().default(false),
  boot: z.boolean().default(true),
  city: z.object({ name: z.string().max(80), lat: z.number(), lon: z.number() }).default({ name: "Cobán, Alta Verapaz", lat: 15.4708, lon: -90.3711 }),
  memory: z.boolean().default(true),
  aiBudget: z.number().nonnegative().nullable().default(5),
  voice: z.object({ engine: z.enum(["navegador", "elevenlabs"]), voiceId: z.string().max(80), auto: z.boolean() }).default({ engine: "navegador", voiceId: "", auto: false }),
  links: z.array(z.object({ label: z.string().min(1).max(40), url: z.url({ protocol: /^https?$/ }) })).max(24).default([]),
  layout: z.record(z.string(), z.array(z.object({ i: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number() })).max(40)).default({}),
  pomodoro: z.object({ focus: z.number().int().min(1).max(180), rest: z.number().int().min(1).max(60) }).default({ focus: 25, rest: 5 }),
  xp: z.record(z.string(), z.number().int().min(0).max(1000)).default({}),
});
export type Settings = z.infer<typeof Settings>;
export const parseSettings = (v: unknown): Settings => Settings.safeParse(v ?? {}).data ?? Settings.parse({});
