// Espacio de demostración: datos ficticios, marcados con is_demo y separados por RLS de los reales.
import { as, sql, type Ctx, type Row } from "./db";
import { addDays, addMonths, monthStart, today, toUtc } from "./time";
import { seedCategories } from "./seed";

export async function purgeDemo(userId: string) {
  const ts = await sql`select distinct table_name as n from information_schema.columns where table_schema = 'nexus' and column_name = 'is_demo' and table_name not in ('_base','ai_providers','agents','automations','integrations','devices','device_metrics','backups','ai_usage')`;
  await sql.begin(async (tx) => { await tx`set constraints all deferred`; for (const t of ts) await tx`delete from ${tx(`nexus.${t.n}`)} where user_id = ${userId} and is_demo`; });
}
export async function seedDemo(userId: string) {
  await purgeDemo(userId);
  const ctx: Ctx = { userId, demo: true }, now = today(), D = (n: number) => addDays(now, n), at = (d: number, t: string) => toUtc(D(d), t);
  await seedCategories(ctx);
  await as(ctx, async (tx) => {
    const ins = async (table: string, rows: Row[]) => { const out: Row[] = []; for (const r of rows) { const [x] = await tx`insert into ${tx(`nexus.${table}`)} ${tx(r)} returning *`; out.push(x!); } return out; };
    const cats = new Map((await tx`select id, name from nexus.categories`).map((c) => [c.name as string, c.id as string])), C = (n: string) => cats.get(n)!;
    const [cash, bank, agency] = await ins("accounts", [{ name: "Efectivo (demo)", kind: "efectivo", opening_balance: 400 }, { name: "Banco Ficticio (demo)", kind: "banco", opening_balance: 2800 }, { name: "Agencia (demo)", kind: "banco", scope: "negocio", opening_balance: 1500 }]);
    const clients = await ins("clients", [
      { name: "Lucía Ejemplo", company: "Café Mirador (ficticio)", status: "activo", email: "lucia@ejemplo.test", phone: "+502 0000 0001", source: "Referido", last_contact: D(-2) },
      { name: "Mario Muestra", company: "Ferretería Muestra (ficticio)", status: "activo", email: "mario@ejemplo.test", phone: "+502 0000 0002", source: "Instagram", last_contact: D(-5) },
      { name: "Ana Prueba", company: "Clínica Prueba (ficticio)", status: "prospecto", phone: "+502 0000 0003", source: "Web", last_contact: D(-9) },
      { name: "Diego Demo", company: "Tours Demo (ficticio)", status: "prospecto", phone: "+502 0000 0004", source: "Referido", last_contact: D(-12) },
      { name: "Sofía Ficticia", company: "Boutique Ficticia", status: "prospecto", phone: "+502 0000 0005", source: "Facebook", last_contact: D(-1) }]);
    const projects = await ins("projects", [
      { name: "Sitio web Café Mirador", client_id: clients[0]!.id, status: "en_desarrollo", progress: 72, budget: 4500, starts_on: D(-21), due_on: D(6) },
      { name: "Tienda en línea Ferretería", client_id: clients[1]!.id, status: "revision", progress: 90, budget: 7200, starts_on: D(-40), due_on: D(2) },
      { name: "Automatización de citas", client_id: clients[0]!.id, status: "planificado", progress: 10, budget: 3000, starts_on: D(3), due_on: D(28) },
      { name: "Landing de temporada", client_id: clients[1]!.id, status: "entregado", progress: 100, budget: 1800, starts_on: D(-70), due_on: D(-45) }]);
    await ins("deals", [
      { title: "Web clínica con citas", client_id: clients[2]!.id, stage: "propuesta", value: 6500, probability: 50, expected_close: D(9) }, { title: "Catálogo de tours", client_id: clients[3]!.id, stage: "contactado", value: 3800, probability: 30, expected_close: D(18) },
      { title: "Tienda boutique", client_id: clients[4]!.id, stage: "negociacion", value: 5200, probability: 75, expected_close: D(4) }, { title: "Chatbot de reservas", client_id: clients[3]!.id, stage: "nuevo", value: 2500, probability: 15, expected_close: D(30) },
      { title: "Landing de temporada", client_id: clients[1]!.id, stage: "ganado", value: 1800, probability: 100, closed_at: D(-72) }, { title: "Tienda en línea", client_id: clients[1]!.id, stage: "ganado", value: 7200, probability: 100, closed_at: D(-3) }, { title: "Menú digital", client_id: clients[0]!.id, stage: "perdido", value: 900, probability: 0, closed_at: D(-30) }]);
    await ins("biz_docs", [
      { kind: "factura", number: "FAC-DEMO-001", title: "Segundo pago tienda en línea", client_id: clients[1]!.id, project_id: projects[1]!.id, status: "enviado", items: tx.json([{ desc: "Tienda en línea, 50% restante", qty: 1, price: 3600 }]), total: 3600, issued_on: D(-4), due_on: D(5) },
      { kind: "cotizacion", number: "COT-DEMO-001", title: "Web clínica con citas", client_id: clients[2]!.id, status: "enviado", items: tx.json([{ desc: "Sitio web", qty: 1, price: 4500 }, { desc: "Módulo de citas", qty: 1, price: 2000 }]), total: 6500, advance: 3250, issued_on: D(-3), due_on: D(12) },
      { kind: "contrato", number: "CON-DEMO-001", title: "Sitio web Café Mirador", client_id: clients[0]!.id, project_id: projects[0]!.id, status: "aceptado", items: tx.json([]), total: 4500, advance: 2250, advance_paid: true, issued_on: D(-22), due_on: D(6) }]);
    await ins("recurring", [{ name: "Mantenimiento Café Mirador", client_id: clients[0]!.id, amount: 350, next_charge: D(8) }, { name: "Soporte Ferretería", client_id: clients[1]!.id, amount: 450, next_charge: D(14) }]);
    await ins("followups", [{ client_id: clients[2]!.id, subject: "Resolver dudas de la cotización", due_on: now, channel: "whatsapp" }, { client_id: clients[4]!.id, subject: "Confirmar fecha de inicio", due_on: D(1), channel: "llamada" }]);
    await ins("portfolio", [{ title: "Landing de temporada (demo)", description: "Trabajo ficticio de ejemplo.", tags: ["landing"], delivered_on: D(-45), published: true }]);
    // Seis meses de movimientos deterministas
    const ms = monthStart(now), txs: Row[] = [];
    for (let m = -5; m <= 0; m++) {
      const base = addMonths(ms, m), add = (d: number, r: Row) => { const day = addDays(base, d - 1); if (day <= now) txs.push({ day, scope: "personal", currency: "GTQ", ...r }); };
      add(1, { kind: "ingreso", amount: 3800, description: "Pago quincenal (demo)", category_id: C("Salario"), account_id: bank!.id }); add(15, { kind: "ingreso", amount: 3800, description: "Pago quincenal (demo)", category_id: C("Salario"), account_id: bank!.id });
      add(3, { kind: "gasto", amount: 1500, description: "Renta (demo)", category_id: C("Vivienda"), account_id: bank!.id }); add(5, { kind: "gasto", amount: 320 + ((m + 5) * 37) % 90, description: "Luz e internet (demo)", category_id: C("Servicios"), account_id: bank!.id });
      add(1, { kind: "gasto", amount: 640, description: "Despensa (demo)", category_id: C("Supermercado"), account_id: bank!.id }); add(14, { kind: "gasto", amount: 410 + ((m + 5) * 53) % 120, description: "Despensa (demo)", category_id: C("Supermercado"), account_id: bank!.id });
      for (let d = 1; d < 29; d += 3) add(d, { kind: "gasto", amount: 28 + ((d * 17 + (m + 5) * 11) % 60), description: d % 2 ? "Almuerzo (demo)" : "Café (demo)", category_id: C("Comida"), account_id: cash!.id });
      for (const d of [2, 9, 16, 23]) add(d, { kind: "gasto", amount: 110 + ((d * 7 + m * 13 + 65) % 50), description: "Gasolina (demo)", category_id: C("Transporte"), account_id: cash!.id });
      add(2, { kind: "transferencia", amount: 1100, description: "Retiro (demo)", account_id: bank!.id, to_account_id: cash!.id }); add(18, { kind: "gasto", amount: 850, description: "Cuota préstamo (demo)", category_id: C("Deudas"), account_id: bank!.id });
      add(1, { kind: "ingreso", amount: 1400 + ((m + 5) * 420) % 1900, description: "Proyecto web (demo)", category_id: C("Ventas"), account_id: agency!.id, scope: "negocio", client_id: clients[(m + 5) % 2]!.id, project_id: projects[(m + 5) % 2]!.id });
      add(8, { kind: "ingreso", amount: 800, description: "Mantenimientos (demo)", category_id: C("Ingresos recurrentes"), account_id: agency!.id, scope: "negocio", client_id: clients[0]!.id }); add(1, { kind: "gasto", amount: 210, description: "Hosting y dominios (demo)", category_id: C("Herramientas digitales"), account_id: agency!.id, scope: "negocio", project_id: projects[0]!.id });
      add(12, { kind: "gasto", amount: 300, description: "Pauta en redes (demo)", category_id: C("Publicidad"), account_id: agency!.id, scope: "negocio" });
    }
    await ins("transactions", txs);
    await ins("budgets", [{ category_id: C("Comida"), amount: 600 }, { category_id: C("Transporte"), amount: 650 }, { category_id: C("Supermercado"), amount: 1100 }]);
    await ins("debts", [{ name: "Préstamo Banco Ficticio", kind: "bancaria", counterparty: "Banco Ficticio", principal: 15000, balance: 8200, interest_rate: 22, installment: 850, next_due: D(3) }, { name: "Préstamo familiar (demo)", kind: "personal", counterparty: "Familiar ficticio", principal: 1200, balance: 600, next_due: D(11) }, { name: "Equipo vendido (demo)", kind: "por_cobrar", counterparty: "Conocido ficticio", principal: 900, balance: 500, next_due: D(7), installment: 250 }]);
    await ins("subscriptions", [{ name: "Música (demo)", amount: 6.99, currency: "USD", next_charge: D(5) }, { name: "Almacenamiento (demo)", amount: 24, next_charge: D(12) }, { name: "Editor de video (demo)", amount: 19, currency: "USD", next_charge: D(20), scope: "negocio" }]);
    await ins("savings", [{ name: "Fondo de emergencia (demo)", target: 12000, saved: 4300, due_on: D(240) }, { name: "Computadora nueva (demo)", target: 9000, saved: 2700, due_on: D(150) }]);
    await ins("assets", [{ name: "Laptop (demo)", kind: "equipo", value: 5500 }, { name: "Motocicleta (demo)", kind: "vehiculo", value: 9500 }]);
    const goals = await ins("goals", [{ title: "Cerrar 4 proyectos este trimestre (demo)", area: "comercial", current_value: 2, target_value: 4, unit: "proyectos", due_on: D(55) }, { title: "Leer 6 libros (demo)", area: "personal", current_value: 4, target_value: 6, unit: "libros", due_on: D(120) }, { title: "Terminar curso de automatización (demo)", area: "profesional", current_value: 35, target_value: 100, unit: "%", due_on: D(40) }]);
    await ins("tasks", [
      { title: "Enviar avance a Café Mirador", priority: 3, due_at: at(0, "16:00"), scope: "negocio", project_id: projects[0]!.id, estimate_min: 45, status: "en_progreso" }, { title: "Publicar tienda de la ferretería", priority: 4, due_at: at(1, "12:00"), scope: "negocio", project_id: projects[1]!.id, estimate_min: 90 },
      { title: "Pagar recibo de luz", priority: 3, due_at: at(-1, "18:00"), estimate_min: 10 }, { title: "Preparar contenido de la semana", priority: 2, due_at: at(3, "10:00"), scope: "negocio", estimate_min: 60 }, { title: "Agendar revisión médica", priority: 2, estimate_min: 10 },
      { title: "Módulo 4 del curso", priority: 2, due_at: at(2, "20:00"), goal_id: goals[2]!.id, estimate_min: 50 }, { title: "Diseñar portada del catálogo", priority: 2, scope: "negocio", status: "revision", estimate_min: 60 },
      ...[0, 0, -1, -2, -2, -3, -4, -5].map((d, i) => ({ title: `Tarea completada de ejemplo ${i + 1}`, priority: 2, status: "hecha", completed_at: d ? at(d, "15:00") : new Date(Math.max(toUtc(now).getTime(), Date.now() - (i + 1) * 1200e3)) }))]);
    await ins("events", [{ title: "Llamada con Boutique Ficticia", starts_at: at(0, "10:30"), ends_at: at(0, "11:00"), category: "trabajo" }, { title: "Bloque de desarrollo", starts_at: at(0, "14:00"), ends_at: at(0, "16:00"), category: "trabajo" }, { title: "Entrenamiento", starts_at: at(0, "18:30"), ends_at: at(0, "19:30"), category: "personal" },
      { title: "Entrega tienda en línea", starts_at: at(2, "00:00"), ends_at: at(2, "23:59"), all_day: true, category: "entrega" }, { title: "Reunión de propuesta", starts_at: at(1, "09:00"), ends_at: at(1, "10:00"), category: "trabajo", location: "Videollamada" }, { title: "Almuerzo familiar", starts_at: at(4, "12:30"), ends_at: at(4, "14:30"), category: "personal" }]);
    const habits = await ins("habits", [{ name: "Leer 20 minutos", target_per_week: 5 }, { name: "Ejercicio", target_per_week: 4 }, { name: "Revisar finanzas", target_per_week: 3 }, { name: "Tomar 2 litros de agua", target_per_week: 7 }]);
    const logs: Row[] = []; habits.forEach((h, i) => { for (let d = -34; d <= 0; d++) if ((d * 7 + i * 5 + 300) % (i + 3) !== 0 && !(d === 0 && i > 1)) logs.push({ habit_id: h.id, day: D(d) }); }); await ins("habit_logs", logs);
    await ins("xp_events", logs.filter((l) => l.day >= D(-20)).map((l, i) => ({ source: "habito", source_id: `demo-${i}`, points: 5, reason: "Hábito cumplido (demo)", created_at: toUtc(l.day, "20:00") < new Date() ? toUtc(l.day, "20:00") : new Date() })));
    await ins("routines", [{ name: "Arranque de mañana", moment: "mañana", steps: tx.json(["Tender la cama", "Agua y estiramiento", "Revisar el plan de NEXUS"]) }, { name: "Cierre nocturno", moment: "noche", steps: tx.json(["Anotar gastos del día", "Preparar ropa", "Leer"]) }]);
    await ins("sleep_logs", Array.from({ length: 14 }, (_, i) => ({ day: D(-i), hours: 6.2 + ((i * 13) % 20) / 10, quality: 3 + (i % 3), bed_time: "22:45", wake_time: "05:50" })));
    await ins("moods", Array.from({ length: 14 }, (_, i) => ({ day: D(-i), mood: 3 + ((i * 3) % 3), energy: 2 + ((i * 5) % 4) })));
    await ins("workouts", [1, 3, 6, 8, 10].map((d, i) => ({ day: D(-d), kind: i % 2 ? "Correr" : "Pesas", minutes: 35 + i * 5, intensity: 3 + (i % 2), calories: 260 + i * 20 })));
    await ins("meals", [{ day: now, moment: "desayuno", description: "Huevos, frijoles y fruta (demo)", calories: 480, water_ml: 500 }, { day: D(-1), moment: "almuerzo", description: "Pollo con ensalada (demo)", calories: 620, water_ml: 600 }]);
    await ins("journal", [{ day: D(-1), title: "Entrada de ejemplo", body: "Texto ficticio para mostrar cómo se ve tu diario." }]);
    await ins("pomodoros", [0, 0, -1, -2, -3, -4].map((d) => ({ day: D(d), minutes: 25, label: "Desarrollo (demo)" })));
    await ins("learning", [{ title: "Automatización con n8n (demo)", kind: "curso", progress: 35, hours: 9 }, { title: "Diseño de interfaces (demo)", kind: "libro", progress: 60, hours: 6 }]);
    await ins("shopping", [{ name: "Café", qty: "1 lb", category: "Despensa", price: 45 }, { name: "Huevos", qty: "1 cartón", category: "Despensa", price: 38 }, { name: "Cable HDMI", qty: "1", category: "Oficina", price: 60, done: true }]);
    await ins("wishlist", [{ name: "Monitor 27 pulgadas (demo)", price: 1900, priority: 3, status: "ahorrando" }, { name: "Silla ergonómica (demo)", price: 1400, priority: 2 }]);
    await ins("rewards", [{ name: "Noche de película", cost: 80 }, { name: "Café especial", cost: 40 }]);
    await ins("notes", [{ title: "Bienvenida al espacio de demostración", body: "# Espacio de demostración\n\nTodo lo que ves aquí es **ficticio** y está separado de tus datos reales.\n\n- Explora cada módulo\n- Habla con NEXUS\n- Sal desde *Ajustes › Datos* cuando quieras", pinned: true, folder: "Inicio" }, { title: "Checklist de entrega web", kind: "conocimiento", folder: "Agencia", body: "1. Velocidad\n2. SEO básico\n3. Formularios\n4. Respaldo" }]);
    await ins("emails", [{ external_id: "demo-1", sender: "Lucía Ejemplo", subject: "Ajuste en la sección de menú", snippet: "¿Podemos cambiar las fotos antes del viernes? (correo ficticio)", received_at: new Date(Date.now() - 2 * 3600e3), unread: true, important: true, label: "Cliente" }, { external_id: "demo-2", sender: "Banco Ficticio", subject: "Tu cuota vence en 3 días", snippet: "Aviso ficticio de demostración.", received_at: new Date(Date.now() - 9 * 3600e3), unread: true, important: true, label: "Finanzas" }]);
    await ins("notifications", [{ title: "Estás en el espacio de demostración", body: "Los datos son ficticios y no se mezclan con los tuyos.", kind: "info", link: "/ajustes?t=datos" }]);
  });
}
