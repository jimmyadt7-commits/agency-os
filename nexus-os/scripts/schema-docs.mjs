// Genera docs/ESQUEMA.md a partir de la base real. Uso: npm run db:docs
import { existsSync, writeFileSync } from "node:fs";
import postgres from "postgres";
if (existsSync(".env")) process.loadEnvFile(".env");
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
const cols = await sql`select c.relname as t, c.relrowsecurity as rls, a.attname as col, format_type(a.atttypid, a.atttypmod) as type, a.attnotnull as nn, pg_get_expr(d.adbin, d.adrelid) as def, (select string_agg(pg_get_constraintdef(k.oid), '; ') from pg_constraint k where k.conrelid = c.oid and k.contype = 'f' and a.attnum = any(k.conkey)) as fk
  from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum where n.nspname = 'nexus' and c.relkind = 'r' and c.relname not like '\\_%' order by c.relname, a.attnum`;
const pol = await sql`select tablename, policyname, cmd, qual from pg_policies where schemaname = 'nexus'`, tables = [...new Set(cols.map((c) => c.t))], esc = (s) => String(s ?? "").replaceAll("|", "\\|");
const ref = (fk) => [...new Set([...(fk ?? "").matchAll(/REFERENCES (?:nexus\.)?(\w+)/g)].map((m) => m[1]))].join(", ");
let md = `# Esquema de la base de datos\n\nGenerado desde PostgreSQL con \`npm run db:docs\`. Esquema privado \`nexus\`, ${tables.length} tablas. Las migraciones están en \`db/migrations\`.\n\nTodas las tablas de contenido llevan \`user_id\` e \`is_demo\`. La aplicación consulta con el rol \`nexus_app\`, limitado por RLS a la persona y al espacio (real o demostración) activos en la transacción.\n\n## Índice\n\n${tables.map((t) => `[${t}](#${t})`).join(" · ")}\n`;
for (const t of tables) { const cs = cols.filter((c) => c.t === t), ps = pol.filter((p) => p.tablename === t); md += `\n## ${t}\n\n${cs[0].rls ? (ps.length ? "RLS activo." : "RLS activo sin políticas: sólo el servidor la lee.") : "Sin RLS."}\n\n| Columna | Tipo | Obligatoria | Predeterminado | Referencia |\n|---|---|---|---|---|\n${cs.map((c) => `| ${c.col} | ${esc(c.type)} | ${c.nn ? "sí" : ""} | ${c.def ? `\`${esc(c.def)}\`` : ""} | ${ref(c.fk)} |`).join("\n")}\n`; }
writeFileSync("docs/ESQUEMA.md", md); console.log(`docs/ESQUEMA.md: ${tables.length} tablas`); await sql.end();
