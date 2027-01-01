// Aplica db/migrations en orden, una transacción por archivo. Uso: DATABASE_URL=... npm run db:migrate
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import postgres from "postgres";
if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL;
if (!url) { console.error("Falta DATABASE_URL (ver .env.example)"); process.exit(1); }
const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await sql`create schema if not exists nexus`;
  await sql`create table if not exists nexus._migrations (name text primary key, sha text not null, at timestamptz default now())`;
  const dir = new URL("../db/migrations/", import.meta.url);
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    const body = readFileSync(new URL(name, dir), "utf8");
    const sha = createHash("sha256").update(body).digest("hex");
    const [done] = await sql`select sha from nexus._migrations where name = ${name}`;
    if (done) {
      if (done.sha !== sha) console.warn(`  aviso: ${name} cambió después de aplicarse`);
      continue;
    }
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into nexus._migrations (name, sha) values (${name}, ${sha})`;
    });
    console.log(`  aplicada ${name}`);
  }
  console.log("Base de datos al día.");
} catch (e) { console.error("Migración fallida:", e.message); process.exitCode = 1; } finally { await sql.end(); }
