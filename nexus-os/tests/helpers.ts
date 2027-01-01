import { sql, type Ctx } from "@/lib/db";
import { seedAccount } from "@/lib/seed";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
export async function account(tag: string): Promise<Ctx> {
  const [u] = await sql`insert into nexus.users (email, name, password_hash) values (${`${tag}-${crypto.randomUUID()}@prueba.test`}, 'Prueba', 'x') returning id`;
  const ctx = { userId: u!.id as string, demo: false }; await seedAccount(ctx); return ctx;
}
export const drop = (c: Ctx) => sql`delete from nexus.users where id = ${c.userId}`;
export async function mock(h: (req: IncomingMessage, body: string, res: ServerResponse) => unknown) {
  const s = createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)).on("end", async () => { const out = await h(q, b, r); if (out !== undefined && !r.writableEnded) { r.setHeader("content-type", "application/json"); r.end(JSON.stringify(out)); } }); });
  await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, close: () => new Promise((ok) => s.close(ok)) };
}
