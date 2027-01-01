import type { IconName } from "./icons";
import type { EntityKey } from "@/lib/entities";
export type Nav = { href: string; l: string; icon: IconName; words?: string };
export const GROUPS: { l: string; items: Nav[] }[] = [
  { l: "Centro", items: [{ href: "/", l: "Inicio", icon: "home", words: "dashboard panel" }, { href: "/nexus", l: "NEXUS", icon: "orb", words: "asistente chat ia voz" }, { href: "/agentes", l: "Agentes", icon: "agents", words: "atlas mercury pixel forge vault oracle" }] },
  { l: "Trabajo", items: [{ href: "/agency", l: "Agency OS", icon: "agency", words: "crm clientes ventas proyectos negocio" }, { href: "/finanzas", l: "Finanzas", icon: "wallet", words: "dinero gastos ingresos deudas" }, { href: "/automatizaciones", l: "Automatizaciones", icon: "auto", words: "flujos n8n" }] },
  { l: "Día", items: [{ href: "/calendario", l: "Calendario", icon: "calendar", words: "agenda eventos" }, { href: "/tareas", l: "Tareas", icon: "tasks", words: "kanban pendientes" }, { href: "/notas", l: "Notas", icon: "notes", words: "conocimiento documentos markdown" }, { href: "/enfoque", l: "Enfoque", icon: "focus", words: "pomodoro concentracion" }] },
  { l: "Vida", items: [{ href: "/metas", l: "Metas", icon: "goals", words: "objetivos" }, { href: "/habitos", l: "Hábitos", icon: "habits", words: "rutinas" }, { href: "/bienestar", l: "Bienestar", icon: "wellness", words: "sueño entrenamiento comida diario animo" }, { href: "/listas", l: "Listas", icon: "lists", words: "compras deseos" }, { href: "/aprendizaje", l: "Aprendizaje", icon: "learn", words: "cursos libros" }, { href: "/progreso", l: "Progreso", icon: "progress", words: "nivel xp logros recompensas racha" }] },
  { l: "Sistema", items: [{ href: "/aprobaciones", l: "Aprobaciones", icon: "approve" }, { href: "/integraciones", l: "Integraciones", icon: "plug", words: "gmail notion github spotify telegram whatsapp" }, { href: "/dispositivos", l: "Dispositivos", icon: "devices", words: "cpu ram servidor" }, { href: "/ajustes", l: "Ajustes", icon: "settings", words: "configuracion ia modelos seguridad apariencia respaldos" }] },
];
export const NAV = GROUPS.flatMap((g) => g.items);
export const QUICK: { k: EntityKey; l: string; icon: IconName; preset?: Record<string, unknown> }[] = [
  { k: "tasks", l: "Nueva tarea", icon: "tasks" }, { k: "transactions", l: "Registrar gasto", icon: "out", preset: { kind: "gasto" } }, { k: "transactions", l: "Registrar ingreso", icon: "inc", preset: { kind: "ingreso" } }, { k: "events", l: "Nuevo evento", icon: "calendar" }, { k: "notes", l: "Nueva nota", icon: "notes" }, { k: "clients", l: "Nuevo prospecto", icon: "users" }, { k: "deals", l: "Nueva oportunidad", icon: "funnel" }, { k: "moods", l: "Registrar ánimo", icon: "smile" },
];
