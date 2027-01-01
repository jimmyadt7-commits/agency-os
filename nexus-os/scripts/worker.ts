import { loop } from "../src/lib/worker";
import { sql } from "../src/lib/db";
const stop = loop(Number(process.env.NEXUS_WORKER_LANES || 3));
console.log("NEXUS worker en marcha. Ctrl+C para detener.");
for (const s of ["SIGINT", "SIGTERM"] as const) process.once(s, async () => { await stop(); await sql.end({ timeout: 5 }); process.exit(0); });
