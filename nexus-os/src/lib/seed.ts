// Configuración inicial de una cuenta: agentes, categorías y automatizaciones. No crea datos personales ni financieros.
import { as, type Ctx } from "./db";
import { DEFAULT_AGENTS } from "./agents";
import { DEFAULT_AUTOMATIONS } from "./automation/defaults";
import { nextFor } from "./automation/engine";

const CATS: [string, "gasto" | "ingreso", string[]][] = [
  ["Comida", "gasto", ["almuerzo", "desayuno", "cena", "restaurante", "café", "pollo", "tacos", "refacción", "pizza"]], ["Supermercado", "gasto", ["super", "despensa", "mercado", "tortillas"]], ["Transporte", "gasto", ["gasolina", "bus", "taxi", "uber", "tuc tuc", "parqueo", "pasaje"]],
  ["Vivienda", "gasto", ["renta", "alquiler", "reparación"]], ["Servicios", "gasto", ["luz", "agua", "internet", "teléfono", "recarga", "saldo"]], ["Salud", "gasto", ["medicina", "doctor", "farmacia", "dentista"]], ["Educación", "gasto", ["curso", "libro", "universidad", "colegio"]],
  ["Entretenimiento", "gasto", ["cine", "juego", "salida", "concierto"]], ["Ropa", "gasto", ["zapatos", "camisa", "pantalón"]], ["Suscripciones", "gasto", ["netflix", "spotify", "suscripción"]], ["Deudas", "gasto", ["cuota", "préstamo", "tarjeta", "abono"]],
  ["Herramientas digitales", "gasto", ["hosting", "dominio", "software", "licencia", "api"]], ["Publicidad", "gasto", ["anuncios", "pauta", "ads"]], ["Otros gastos", "gasto", []],
  ["Salario", "ingreso", ["sueldo", "quincena", "bonificación"]], ["Ventas", "ingreso", ["cliente", "página web", "proyecto", "anticipo", "venta"]], ["Ingresos recurrentes", "ingreso", ["mantenimiento", "iguala", "mensualidad"]], ["Otros ingresos", "ingreso", ["regalo", "reembolso"]],
];
export async function seedCategories(ctx: Ctx) {
  await as(ctx, async (tx) => { for (const [name, kind, keywords] of CATS) await tx`insert into nexus.categories (name, kind, keywords) values (${name}, ${kind}, ${keywords}) on conflict do nothing`; });
}
export async function seedAccount(ctx: Ctx) {
  await as(ctx, async (tx) => {
    for (const a of DEFAULT_AGENTS) await tx`insert into nexus.agents (slug, name, role, color, personality, instructions, tools, position) values (${a.slug}, ${a.name}, ${a.role}, ${a.color}, ${a.personality}, ${a.instructions}, ${a.tools}, ${tx.json(a.position)}) on conflict do nothing`;
    for (const a of DEFAULT_AUTOMATIONS) await tx`insert into nexus.automations (slug, name, description, enabled, graph, next_run_at) values (${a.slug}, ${a.name}, ${a.description}, ${a.enabled}, ${tx.json(a.graph as never)}, ${nextFor(a.graph, a.enabled)})`;
  });
  await seedCategories(ctx);
}
