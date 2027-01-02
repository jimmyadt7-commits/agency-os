// Prepara .env con claves aleatorias. Nunca sobrescribe uno existente.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (existsSync(".env")) { console.log("Ya existe .env: no se modificó."); process.exit(0); }
const pass = randomBytes(18).toString("base64url"), set = (s, k, v) => s.replace(new RegExp(`^${k}=.*$`, "m"), () => `${k}=${v}`);
let t = readFileSync(".env.example", "utf8");
t = set(t, "DATABASE_URL", `postgres://nexus:${pass}@127.0.0.1:5432/nexus`); t = set(t, "NEXUS_MASTER_KEY", randomBytes(32).toString("base64"));
t = set(t, "NEXUS_SETUP_TOKEN", randomBytes(18).toString("base64url")); t = set(t, "NEXUS_CRON_SECRET", randomBytes(24).toString("base64url"));
writeFileSync(".env", `${t}\n# Contraseña de la base de datos que usa docker compose\nNEXUS_DB_PASSWORD=${pass}\n`, { mode: 0o600, flag: "wx" });
console.log(`Listo: .env creado con claves nuevas.

Guarda una copia de NEXUS_MASTER_KEY en un lugar seguro: sin ella no se pueden abrir credenciales ni respaldos.

Con Docker:   docker compose up -d --build   y abre http://localhost:3000
Desarrollo:   docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db, npm run db:migrate, npm run dev`);
