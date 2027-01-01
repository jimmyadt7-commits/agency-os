export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXUS_INLINE_WORKER === "0" || !process.env.DATABASE_URL) return;
  const g = globalThis as { __nexusLoop?: boolean };
  if (g.__nexusLoop) return;
  g.__nexusLoop = true;
  (await import("./lib/worker")).loop();
}
