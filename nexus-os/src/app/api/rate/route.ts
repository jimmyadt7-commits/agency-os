import { sql } from "@/lib/db";
import { route, AppError } from "@/lib/http";
/** Tipo de cambio de referencia del Banco de Guatemala. */
export const POST = route(async ({ user }) => {
  const r = await fetch(process.env.NEXUS_UPSTREAM_BANGUAT || "https://www.banguat.gob.gt/variables/ws/TipoCambio.asmx", { method: "POST", signal: AbortSignal.timeout(10_000), headers: { "content-type": "text/xml; charset=utf-8", soapaction: '"http://www.banguat.gob.gt/variables/ws/TipoCambioDia"' }, body: '<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><TipoCambioDia xmlns="http://www.banguat.gob.gt/variables/ws/" /></soap:Body></soap:Envelope>' }).catch(() => null);
  const v = Number((await r?.text().catch(() => ""))?.match(/<referencia>([\d.]+)<\/referencia>/)?.[1]); if (!(v > 1 && v < 50)) throw new AppError("El Banco de Guatemala no respondió. Puedes escribir el tipo de cambio a mano.", 503);
  const at = new Date().toISOString(); await sql`update nexus.users set settings = settings || ${sql.json({ usdRate: v, usdRateAt: at })} where id = ${user.id}`; return { rate: v, at };
});
