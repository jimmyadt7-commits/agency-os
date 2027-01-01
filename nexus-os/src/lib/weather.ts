import { api } from "./net";
import { AppError } from "./errors";
import type { Settings } from "./settings";
const cache = new Map<string, { at: number; v: unknown }>();
export const WMO: Record<number, [string, "sol" | "nubes" | "parcial" | "lluvia" | "tormenta" | "niebla"]> = { 0: ["Despejado", "sol"], 1: ["Mayormente despejado", "parcial"], 2: ["Parcialmente nublado", "parcial"], 3: ["Nublado", "nubes"], 45: ["Niebla", "niebla"], 48: ["Niebla", "niebla"], 51: ["Llovizna ligera", "lluvia"], 53: ["Llovizna", "lluvia"], 55: ["Llovizna intensa", "lluvia"], 61: ["Lluvia ligera", "lluvia"], 63: ["Lluvia", "lluvia"], 65: ["Lluvia fuerte", "lluvia"], 80: ["Chubascos ligeros", "lluvia"], 81: ["Chubascos", "lluvia"], 82: ["Chubascos fuertes", "lluvia"], 95: ["Tormenta", "tormenta"], 96: ["Tormenta con granizo", "tormenta"], 99: ["Tormenta con granizo", "tormenta"] };
export async function weather(c: Settings["city"]) {
  const k = `${c.lat},${c.lon}`, hit = cache.get(k);
  if (hit && Date.now() - hit.at < 15 * 60e3) return hit.v;
  const q = new URLSearchParams({ latitude: String(c.lat), longitude: String(c.lon), current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day", daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max", timezone: "America/Guatemala", forecast_days: "5" });
  try {
    const r = await api(`${process.env.NEXUS_UPSTREAM_WEATHER || "https://api.open-meteo.com"}/v1/forecast?${q}`, { timeout: 8000 }), w = WMO[r.current.weather_code] ?? ["Sin descripción", "nubes"];
    const v = { city: c.name, temp: Math.round(r.current.temperature_2m), feels: Math.round(r.current.apparent_temperature), humidity: r.current.relative_humidity_2m, wind: Math.round(r.current.wind_speed_10m), day: !!r.current.is_day, text: w[0], icon: w[1], at: new Date().toISOString(),
      days: (r.daily.time as string[]).map((d, i) => ({ day: d, max: Math.round(r.daily.temperature_2m_max[i]), min: Math.round(r.daily.temperature_2m_min[i]), rain: r.daily.precipitation_probability_max[i], icon: (WMO[r.daily.weather_code[i]] ?? w)[1] })) };
    cache.set(k, { at: Date.now(), v }); return v;
  } catch (e) { if (hit) return hit.v; throw e instanceof AppError ? new AppError("El servicio de clima no responde en este momento", 503) : e; }
}
