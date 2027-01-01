// Uso: npx tsx scripts/restore.ts <archivo.nxb> <correo-de-la-cuenta> --confirmar
import { readFile } from "node:fs/promises";
import { sql } from "../src/lib/db";
import { restore } from "../src/lib/backup";
const [file, email, ok] = process.argv.slice(2);
if (!file || !email) { console.error("Uso: npx tsx scripts/restore.ts <archivo.nxb> <correo> --confirmar"); process.exit(1); }
const [u] = await sql`select id from nexus.users where email = ${email.toLowerCase()}`;
if (!u) { console.error("No existe esa cuenta."); process.exit(1); }
if (ok !== "--confirmar") { console.error("Esto REEMPLAZA todos los datos actuales de la cuenta. Agrega --confirmar para continuar."); process.exit(1); }
const r = await restore(u.id, await readFile(file));
console.log(`Restaurados ${r.rows} registros del respaldo del ${r.at}.`);
await sql.end();
