#!/usr/bin/env node
// Agente local de NEXUS OS. Sólo lee métricas y las envía por HTTPS; no abre puertos, no recibe órdenes.
// Uso: node nexus-agent.mjs --url https://tu-nexus --token nxd_… [--cada 30] [--servicio "Nombre=http://127.0.0.1:1234"] [--una-vez]
import os from "node:os";
import { execFile } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import { promisify } from "node:util";
const run = promisify(execFile), VERSION = "1.0.0", win = process.platform === "win32", mac = process.platform === "darwin";
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; }, many = (k) => args.flatMap((a, i) => (a === `--${k}` ? [args[i + 1]] : []));
const url = (opt("url", process.env.NEXUS_URL) ?? "").replace(/\/$/, ""), token = opt("token", process.env.NEXUS_DEVICE_TOKEN), every = Math.max(15, Number(opt("cada", 30)) || 30);
if (!url || !token) { console.error("Faltan --url y --token. Créalos en NEXUS › Dispositivos › Vincular equipo."); process.exit(1); }
const host = new URL(url).hostname;
if (!url.startsWith("https://") && !/^(localhost|127\.|\[?::1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) { console.error("Por seguridad, fuera de tu red local la dirección debe usar https."); process.exit(1); }
const out = async (cmd, a) => { try { return (await run(cmd, a, { timeout: 8000, windowsHide: true, maxBuffer: 4e6 })).stdout; } catch { return ""; } };
const ps = (c) => out("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", c]);
const pct = (n) => (Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n)) * 10) / 10 : null);

const ticks = () => os.cpus().reduce((t, c) => { const s = Object.values(c.times).reduce((a, b) => a + b, 0); return [t[0] + c.times.idle, t[1] + s]; }, [0, 0]);
async function cpu() { const a = ticks(); await new Promise((r) => setTimeout(r, 1000)); const b = ticks(); return pct(100 - ((b[0] - a[0]) / (b[1] - a[1] || 1)) * 100); }
async function ram() {
  const total = os.totalmem(); let free = os.freemem();
  if (process.platform === "linux") { const m = /MemAvailable:\s+(\d+)/.exec(await readFile("/proc/meminfo", "utf8").catch(() => "")); if (m) free = Number(m[1]) * 1024; }
  if (mac) { const v = await out("vm_stat", []), size = Number(/page size of (\d+)/.exec(v)?.[1] ?? 0), p = (k) => Number(new RegExp(`${k}:\\s+(\\d+)`).exec(v)?.[1] ?? 0); if (size) free = (p("Pages free") + p("Pages inactive") + p("Pages speculative")) * size; }
  return { ram: pct((1 - free / total) * 100), ram_gb: Math.round(total / 2 ** 30) };
}
async function disks() {
  if (win) { const t = await ps("Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID,Size,FreeSpace | ConvertTo-Json -Compress"); try { return [JSON.parse(t)].flat().filter((d) => d.Size).map((d) => ({ name: d.DeviceID, pct: pct((1 - d.FreeSpace / d.Size) * 100), free_gb: Math.round(d.FreeSpace / 2 ** 30) })); } catch { return []; } }
  const seen = new Set();
  return (await out("df", ["-kP"])).split("\n").slice(1).map((l) => l.trim().split(/\s+/)).filter((c) => c.length >= 6 && c[0].startsWith("/dev/") && !/^\/(boot|snap|System\/Volumes\/(?!Data))/.test(c[5]) && Number(c[1]) > 4e6 && !seen.has(c[0]) && seen.add(c[0])).slice(0, 8).map((c) => ({ name: c.slice(5).join(" "), pct: Number(c[4].replace("%", "")), free_gb: Math.round(Number(c[3]) / 2 ** 20) }));
}
async function gpu() {
  const g = (await out("nvidia-smi", ["--query-gpu=utilization.gpu,temperature.gpu,name", "--format=csv,noheader,nounits"])).trim().split("\n")[0]?.split(",").map((x) => x.trim());
  return g?.length >= 3 && Number.isFinite(Number(g[0])) ? { gpu: pct(Number(g[0])), gpu_name: g[2], gpu_temp: Number(g[1]) } : {};
}
async function temp() {
  if (process.platform === "linux") { const v = []; for (const z of await readdir("/sys/class/thermal").catch(() => [])) if (z.startsWith("thermal_zone")) { const t = Number(await readFile(`/sys/class/thermal/${z}/temp`, "utf8").catch(() => "")) / 1000; if (t > 5 && t < 130) v.push(t); } return v.length ? Math.round(Math.max(...v)) : null; }
  if (win) { const t = Number(await ps("(Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction Stop | Measure-Object CurrentTemperature -Maximum).Maximum")); return t ? Math.round(t / 10 - 273.15) : null; }
  return null;
}
async function battery() {
  if (process.platform === "linux") { for (const b of await readdir("/sys/class/power_supply").catch(() => [])) if (/^BAT/.test(b)) return pct(Number(await readFile(`/sys/class/power_supply/${b}/capacity`, "utf8").catch(() => NaN))); return null; }
  if (mac) { const m = /(\d+)%/.exec(await out("pmset", ["-g", "batt"])); return m ? Number(m[1]) : null; }
  if (win) { const n = (await ps("(Get-CimInstance Win32_Battery).EstimatedChargeRemaining")).trim(); return n ? pct(Number(n)) : null; }
  return null;
}
async function probe(name, target, detail) { try { const r = await fetch(target, { signal: AbortSignal.timeout(3000), redirect: "manual" }), ok = r.status < 500; return { name, ok, detail: ok ? String((await detail?.(r).catch(() => "")) ?? "").slice(0, 200) : `Respondió ${r.status}` }; } catch { return { name, ok: false, detail: "" }; } }
async function services() {
  const extra = many("servicio").map((s) => [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)]).filter(([n, u]) => n && /^https?:\/\//.test(u));
  return Promise.all([probe("n8n", "http://127.0.0.1:5678/healthz"), probe("Ollama", "http://127.0.0.1:11434/api/tags", async (r) => { const m = (await r.json()).models ?? []; return `${m.length} ${m.length === 1 ? "modelo" : "modelos"}${m.length ? `: ${m.slice(0, 4).map((x) => x.name).join(", ")}` : ""}`; }), ...extra.map(([n, u]) => probe(n.slice(0, 60), u))]);
}
async function sample() {
  const [c, r, d, g, t, b, s] = await Promise.all([cpu(), ram(), disks(), gpu(), temp(), battery(), services()]), { gpu_temp, ...gp } = g;
  return { version: VERSION, platform: `${{ win32: "Windows", darwin: "macOS", linux: "Linux" }[process.platform] ?? process.platform} ${os.release()} ${os.arch()}`.slice(0, 120), cpu: c, cpu_name: (os.cpus()[0]?.model ?? "").trim().slice(0, 120) || null, ...r, disk: d.length ? Math.max(...d.map((x) => x.pct)) : null, disks: d, ...gp, temp: t ?? gpu_temp ?? null, uptime: Math.round(os.uptime()), battery: b, services: s };
}
let fails = 0;
async function tick() {
  try {
    const r = await fetch(`${url}/api/devices/ingest`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(await sample()), signal: AbortSignal.timeout(15000), redirect: "error" });
    if (r.status === 401) { console.error("NEXUS rechazó la clave. Vincula de nuevo el equipo."); process.exit(2); }
    if (!r.ok) throw new Error(`NEXUS respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
    if (fails || args.includes("--una-vez")) console.log("Métricas enviadas."); fails = 0;
  } catch (e) { fails++; console.error(`Sin conexión con NEXUS (${e.message}). Reintento en breve.`); if (args.includes("--una-vez")) process.exitCode = 1; }
}
await tick();
if (!args.includes("--una-vez")) { console.log(`Agente activo: una muestra cada ${every} s. Ctrl+C para detener.`); const loop = async () => { await tick(); setTimeout(loop, Math.min(600, every * 2 ** Math.min(fails, 4)) * 1000); }; setTimeout(loop, every * 1000); }
