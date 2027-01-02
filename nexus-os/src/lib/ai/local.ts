// Motor local: entiende instrucciones frecuentes en español sin IA, sin costo y sin enviar datos a nadie.
import { addDays, addMonths, parts, today, weekday } from "../time";

export type Intent = { tool: string; args: Record<string, unknown> };
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[¿?¡!]/g, "").replace(/\s+/g, " ").trim();
const DAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const real = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : undefined; };

/** Extrae fecha y hora; devuelve también el texto sin esas partes (sobre la cadena original). */
export function parseWhen(text: string, now = today()) {
  let rest = ` ${text} `, day: string | undefined, time: string | undefined;
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const flat = rest.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); // misma longitud: las entradas llegan en NFC
    const m = flat.match(re);
    if (!m || m.index === undefined) return false;
    fn(m); rest = rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length);
    return true;
  };
  rest = rest.normalize("NFC");
  take(/\s(?:a la|a las|alas|desde las)\s+(\d{1,2})(?:[:.](\d\d))?\s*(am|pm|a\.?\s?m\.?|p\.?\s?m\.?|de la (?:manana|tarde|noche)|del mediodia)?(?=[\s,.]|$)/, (m) => {
    let h = +m[1]!; const sfx = m[3] ?? "";
    if (/^p|tarde|noche|mediodia/.test(sfx) && h < 12) h += 12;
    if (/^a|manana/.test(sfx) && h === 12) h = 0;
    if (!sfx && h >= 1 && h <= 6) h += 12; // «a las 3» se entiende como tarde
    if (h < 24 && +(m[2] ?? 0) < 60) time = `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
  });
  const Y = +now.slice(0, 4);
  void (take(/\s(?:el )?pasado manana(?=[\s,.]|$)/, () => { day = addDays(now, 2); })
    || take(/\s(?:para |de )?hoy(?=[\s,.]|$)/, () => { day = now; }) || take(/\santier(?=[\s,.]|$)/, () => { day = addDays(now, -2); }) || take(/\sayer(?=[\s,.]|$)/, () => { day = addDays(now, -1); })
    || take(/\s(?:para )?manana(?=[\s,.]|$)/, () => { day = addDays(now, 1); })
    || take(/\s(?:en|dentro de) (\d{1,3}) (dia|semana|mes)(?:e?s)?(?=[\s,.]|$)/, (m) => { day = m[2] === "mes" ? addMonths(now, +m[1]!) : addDays(now, +m[1]! * (m[2] === "semana" ? 7 : 1)); })
    || take(/\s(?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=[\s,.]|$)/, (m) => { const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : Y; day = real(y, +m[2]!, +m[1]!); if (!m[3] && day && day < now) day = real(Y + 1, +m[2]!, +m[1]!); })
    || take(new RegExp(`\\s(?:el )?(?:dia )?(\\d{1,2}) de (${MONTHS.join("|")})(?: (?:de|del) (\\d{4}))?(?=[\\s,.]|$)`), (m) => { const mo = MONTHS.indexOf(m[2]!) + 1; day = real(m[3] ? +m[3] : Y, mo, +m[1]!); if (!m[3] && day && day < now) day = real(Y + 1, mo, +m[1]!); })
    || take(new RegExp(`\\s(?:el |este |para el |proximo |el proximo )*(${DAYS.join("|")})(?: que viene| proximo)?(?=[\\s,.]|$)`), (m) => { const n = (DAYS.indexOf(m[1]!) - weekday(now) + 7) % 7; day = addDays(now, n || 7); })
    || take(/\s(?:el|para el) (?:dia )?(\d{1,2})(?=[\s,.]|$)/, (m) => { const d = String(+m[1]!).padStart(2, "0"); const a = real(Y, +now.slice(5, 7), +d); day = a && a >= now ? a : real(+addMonths(now, 1).slice(0, 4), +addMonths(now, 1).slice(5, 7), +d); }));
  return { day, time, rest: rest.replace(/\s+/g, " ").trim().replace(/^(que|de|para|a)\s+/i, "").replace(/[\s,.;:]+$/, "").replace(/\s+(el|para|a|de)$/i, "") };
}
export function parseAmount(text: string) {
  const t = plain(text);
  const m = t.match(/(us\$|\$|q)\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(\s?mil)?(?![\d])/) ?? t.match(/()(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(\s?mil)?\s*(quetzales?|quetzal|gtq|dolares?|usd)/) ?? t.match(/(?:gast[eo]|pague|cobre|recibi|ingreso|gasto|abone|compre)\D{0,25}()(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(\s?mil)?(?!\s*(?:\/|dia|hora|min|de (?:enero|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)))/);
  if (!m) return null;
  const amount = Number(m[2]!.replace(/,/g, "")) * (m[3] ? 1000 : 1);
  return amount > 0 ? { amount, currency: /\$/.test(m[1] ?? "") || /dolar|usd/.test(m[4] ?? "") ? "USD" as const : "GTQ" as const } : null;
}

export function understand(input: string, now = today()): Intent | null {
  const text = input.normalize("NFC").trim(), t = plain(text);
  const is = (re: RegExp) => re.test(t);
  const after = (re: RegExp) => { const flat = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); const m = flat.match(re); return m ? text.slice((m.index ?? 0) + m[0].length).trim() : ""; };

  // Recordatorios y tareas
  if (is(/^(por favor )?(recuerdame|recordame|acuerdame|avisame|hazme acordar|ponme un recordatorio|crea un recordatorio)/)) {
    const w = parseWhen(after(/(recuerdame|recordame|acuerdame|avisame|hazme acordar|ponme un recordatorio|crea un recordatorio)( de| que| para)?/), now);
    if (!w.rest) return null;
    return { tool: "crear_tarea", args: { titulo: cap(w.rest), fecha: w.day ?? now, hora: w.time, recordar: true, prioridad: is(/pagar|deuda|urgente/) ? 3 : 2 } };
  }
  if (is(/^(recuerda|guarda en (tu )?memoria|memoriza|ten en cuenta) (que )?/) && !is(/^recuerda(me)? (pagar|llamar|comprar)/)) { const c = after(/(recuerda|guarda en (tu )?memoria|memoriza|ten en cuenta)( que)?/); if (c.length > 3) return { tool: "guardar_memoria", args: { contenido: cap(c) } }; }
  // Dinero
  const amt = parseAmount(text);
  if (amt && is(/gast|pague|compre|egreso|ingreso|ingrese|cobre|recibi|me pagaron|gane|deposit/) && !is(/^(cuanto|que|como|puedo|debo|agenda|crea(r)? (una )?tarea)/)) {
    const income = is(/ingreso|ingrese|cobre|recibi|me pagaron|gane|deposit/) && !is(/gasto|gaste|pague|compre/);
    const w = parseWhen(text, now);
    const desc = w.rest.replace(/(us\$|\$|q)\s?[\d.,]+(\s?mil)?|[\d.,]+(\s?mil)?\s*(quetzales?|quetzal|gtq|d[oó]lares?|usd)/gi, " ").replace(/^(por favor\s+)?(registra|registrar|anota|apunta|agrega|añade|gast[eéo]|pagu[eé]|compr[eé]|cobr[eé]|recib[ií]|gan[eé]|me pagaron)\s*/i, "").replace(/^\s*(un|una|el|la)?\s*(gasto|ingreso|pago|dep[oó]sito)\s*/i, "").replace(/\b(del?|para el|en el) negocio\b|\bde la agencia\b/gi, " ").replace(/\s+/g, " ").trim().replace(/^(de|en|por|para|del)\s+(?=\S)/i, "").replace(/^(de|en|por|para)\s+/i, "").replace(/\s+(de|en|por|para)$/i, "").replace(/\b(gast[eé])\b/i, "").trim();
    return { tool: "registrar_movimiento", args: { tipo: income ? "ingreso" : "gasto", monto: amt.amount, moneda: amt.currency, categoria: desc || undefined, descripcion: cap(desc), fecha: w.day && w.day <= now ? w.day : undefined, ambito: is(/negocio|agencia|agency os|empresa/) ? "negocio" : "personal" } };
  }
  // Planificación
  if (is(/aplica(r)? (el |ese |este )?plan|confirma(r)? (el )?plan/)) return { tool: "planificar_semana", args: { aplicar: true } };
  if (is(/(organiza|planifica|planea|ordena|acomoda)(me|r)? (mi |la )?(semana)/)) return { tool: "planificar_semana", args: { aplicar: false } };
  if (is(/(organiza|planifica|planea|ordena)(me|r)? (mi |el )?(dia|manana|hoy)/)) return { tool: "planificar_semana", args: { aplicar: false, dias: 1 } };
  // Consultas
  if (is(/(generar|ganar|hacer|conseguir) (mas )?(ingresos|dinero|plata|ventas)|oportunidades de ingreso/)) return { tool: "ideas_ingresos", args: {} };
  if (is(/(rendimiento|resultados|metricas|como va|estado|ventas|numeros).*(agency|agencia|negocio|empresa)|^(muestrame )?(el )?pipeline/)) return { tool: "rendimiento_negocio", args: {} };
  if (is(/correo|email|gmail|bandeja/) && !is(/^(envia|manda|escribe)/)) return { tool: "resumir_correos", args: {} };
  if (is(/(consejo|recomendacion|asesor|analiza|analisis|como mejoro|proyeccion).*(financ|dinero|gasto|ahorro|deuda)|asesor financiero/)) return { tool: "asesor_financiero", args: {} };
  if (is(/cuanto (dinero |plata |efectivo )?(tengo|me queda|hay|debo|gaste|llevo)|(dinero|saldo|balance|plata) (disponible|tengo)?|finanzas|mis deudas|patrimonio/)) return { tool: "resumen_financiero", args: is(/negocio|agencia|empresa/) ? { ambito: "negocio" } : {} };
  if (is(/prospectos?|leads?/) && !is(/^(agrega|crea|anade|nuevo|registra)/)) return { tool: "listar_prospectos", args: {} };
  if (is(/^(agrega|crea|anade|nuevo|registra)( a| un| al)?.*prospecto/)) {
    const c = after(/prospecto:?( llamado| a)?/) || text.replace(/^(agrega|crea|añade|registra)\s+a\s+/i, "").replace(/\s+como prospecto.*$/i, "");
    const phone = c.match(/\+?\d[\d\s-]{6,}\d/)?.[0], name = c.replace(phone ?? "\0", "").replace(/,?\s*(tel[eé]fono|tel|cel)\.?:?\s*$/i, "").replace(/[,\s]+$/, "");
    if (name) return { tool: "crear_prospecto", args: { nombre: cap(name), telefono: phone?.replace(/[\s-]/g, "") } };
  }
  if (is(/(estado|avance|como van).*proyectos?|proyectos activos/)) return { tool: "estado_proyectos", args: {} };
  if (is(/(progreso|avance|como van).*(objetivos?|metas?)|mis (metas|objetivos)/)) return { tool: "progreso_objetivos", args: {} };
  if (is(/dispositivos?|computadora|servidor|cpu|memoria ram/) && is(/estado|como esta|muestra|temperatura|uso/)) return { tool: "estado_dispositivos", args: {} };
  // Acciones
  if (is(/^(por favor )?(elimina|borra|quita)r? (la |el |mi )?(tarea|recordatorio|evento|nota|movimiento|gasto|ingreso)\s/)) { const m = t.match(/(tarea|recordatorio|evento|nota|movimiento|gasto|ingreso)/)![1]!, c = after(/(tarea|recordatorio|evento|nota|movimiento|gasto|ingreso)( de| llamad[oa]| titulad[oa])?:?\s/).replace(/["«»“”]/g, "").replace(/[\s.]+$/, ""); if (c) return { tool: "eliminar_registro", args: { tipo: m === "evento" ? "events" : m === "nota" ? "notes" : /tarea|recordatorio/.test(m) ? "tasks" : "transactions", titulo: c } }; }
  if (is(/^(complete|completa|termine|marca|ya hice|finalice|listo:?)\s/)) { const c = after(/^(complete|completa|termine|marca|ya hice|finalice|listo:?)( como hecha| la tarea| de| con)*( la tarea)?/).replace(/\s+(como )?(hecha|completada|lista|terminada)$/i, "").replace(/["«»]/g, ""); if (c) return { tool: "completar_tarea", args: { titulo: c } }; }
  if (is(/^(crea|agrega|anade|nueva|apunta|anota)( una| la)? tarea/)) { const w = parseWhen(after(/tarea:?( de| para)?/), now); if (w.rest) return { tool: "crear_tarea", args: { titulo: cap(w.rest), fecha: w.day, hora: w.time, prioridad: is(/urgente/) ? 4 : is(/importante/) ? 3 : 2, ambito: is(/cliente|agencia|negocio/) ? "negocio" : "personal" } }; }
  if (is(/^(agenda|agendame|programa|crea un evento|crea una reunion|agrega al calendario|agrega un evento)/)) { const w = parseWhen(after(/^(agenda|agendame|programa|crea un evento|crea una reunion|agrega al calendario|agrega un evento)( una| un)?/), now); if (w.rest) return { tool: "crear_evento", args: { titulo: cap(w.rest), fecha: w.day ?? now, hora: w.time } }; }
  if (is(/(agrega|anade|apunta|pon)\b.*\b(a|en) (la |mi )?(lista( de (las )?compras?)?|compras)/)) { const c = text.replace(/^(agrega|añade|apunta|pon)\s+/i, "").replace(/\s+(a|en) (la |mi )?(lista|compras).*$/i, ""); return { tool: "agregar_compra", args: { productos: c.split(/,| y /).map((s) => cap(s.trim())).filter(Boolean) } }; }
  if (is(/^(crea|agrega|toma|guarda|nueva|anota)( una)? nota/)) { const c = after(/nota:?( que| sobre| de)?/); if (c) return { tool: "crear_nota", args: { titulo: cap(c.slice(0, 80)), contenido: c } }; }
  if (is(/^(busca|investiga|averigua|googlea)( en (internet|la web|google))?( sobre| acerca de| informacion( sobre| de)?)?\s/)) { const c = after(/^(busca|investiga|averigua|googlea)( en (internet|la web|google))?( sobre| acerca de| informacion( sobre| de)?)?/); if (/(mis|mi) (notas|documentos)/.test(plain(c))) return { tool: "buscar_conocimiento", args: { consulta: c.replace(/en (mis|mi) (notas|documentos)/i, "").trim() || c } }; if (c.length > 1) return { tool: "investigar_web", args: { consulta: c } }; }
  if (is(/que (sabes|recuerdas) (de|sobre|acerca)/)) return { tool: "buscar_memoria", args: { consulta: after(/(de|sobre|acerca de)\s/) } };
  if (is(/(agenda|calendario|eventos|reuniones|citas)/)) { const w = parseWhen(text, now); return { tool: "listar_eventos", args: w.day ? { desde: w.day, hasta: w.day } : is(/semana/) ? { desde: now, hasta: addDays(now, 7) } : {} }; }
  if (is(/pendiente|que tengo (hoy|que hacer)|mi dia|resumen (del dia|diario|de hoy)|que hago hoy|prioridades|buenos dias/)) return is(/semana|todas/) ? { tool: "listar_tareas", args: { hasta: addDays(now, 7) } } : { tool: "resumen_dia", args: {} };
  if (is(/(mis|lista|listar|muestra|ver).*tareas/)) return { tool: "listar_tareas", args: {} };
  return null;
}
export const HELP = `Puedo ayudarte sin conexión a una IA con instrucciones como estas:

- ¿Qué tengo pendiente hoy?
- Registra un gasto de Q50 en comida
- ¿Cuánto dinero tengo disponible?
- Muéstrame el rendimiento de Agency OS
- Organiza mi semana
- ¿Qué puedo hacer hoy para generar ingresos?
- Recuérdame pagar una deuda el viernes
- Elimina la tarea Llamar al banco (siempre te pide aprobación)

Para conversar libremente, analizar documentos o imágenes, conecta un proveedor en **Ajustes › Inteligencia artificial**. Ollama es gratuito y corre en tu computadora.`;
export const hourNow = () => parts().h;
