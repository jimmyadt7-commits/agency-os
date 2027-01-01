import { existsSync } from "node:fs";
if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");
const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Falta la variable de entorno ${k}. Revisa .env.example.`);
  return v;
};
export const env = {
  get databaseUrl() { return need("DATABASE_URL"); },
  get listenUrl() { return process.env.DATABASE_LISTEN_URL || need("DATABASE_URL"); },
  get masterKey() {
    const k = Buffer.from(need("NEXUS_MASTER_KEY"), "base64");
    if (k.length !== 32) throw new Error("NEXUS_MASTER_KEY debe ser de 32 bytes en base64 (openssl rand -base64 32).");
    return k;
  },
  get appUrl() { return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""); },
  get isLocal() { return ["localhost", "127.0.0.1", "::1"].includes(new URL(env.appUrl).hostname); },
  get secure() { return env.appUrl.startsWith("https://"); },
  get setupToken() { return process.env.NEXUS_SETUP_TOKEN || ""; },
  get cronSecret() { return process.env.NEXUS_CRON_SECRET || ""; },
  get backupDir() { return process.env.NEXUS_BACKUP_DIR || "backups"; },
  get inlineWorker() { return process.env.NEXUS_INLINE_WORKER !== "0"; },
};
