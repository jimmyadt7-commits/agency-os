// Lee «tailscale status --json» por la entrada estándar y fija la dirección privada en .env.
import { readFileSync, writeFileSync } from "node:fs";
let s; try { s = JSON.parse(readFileSync(0, "utf8")); } catch { console.error("Tailscale no respondió. Vuelve a intentarlo."); process.exit(1); }
const host = s.Self?.DNSName?.replace(/\.$/, "");
if (s.BackendState !== "Running" || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host ?? "")) { console.error("Este equipo todavía no entró a tu red de Tailscale."); process.exit(1); }
if (!s.CertDomains?.includes(host)) { console.error("Falta activar HTTPS en tu red: en la consola de Tailscale entra a DNS, activa MagicDNS y «HTTPS Certificates», y repite este paso."); process.exit(1); }
let t = readFileSync(".env", "utf8");
const get = (k) => t.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim() ?? "", set = (k, v) => { t = new RegExp(`^${k}=`, "m").test(t) ? t.replace(new RegExp(`^${k}=.*$`, "m"), () => `${k}=${v}`) : `${t.trimEnd()}\n${k}=${v}\n`; };
set("APP_URL", `https://${host}`); set("COMPOSE_PROFILES", [...new Set([...get("COMPOSE_PROFILES").split(",").filter(Boolean), "telefono"])].join(","));
writeFileSync(".env", t);
console.log(`
Listo. Desde tus dispositivos con Tailscale abre:

    https://${host}

Si aún no creaste tu cuenta, te pedirá este código: ${get("NEXUS_SETUP_TOKEN")}
La primera visita puede tardar unos segundos mientras se crea el certificado.`);
