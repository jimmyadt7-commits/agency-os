// Registro único de entidades: define API, validación, formularios, tablas, búsqueda y exportación.
export type FieldType = "text" | "textarea" | "markdown" | "number" | "money" | "percent" | "date" | "datetime" | "time" | "select" | "bool" | "tags" | "ref" | "rating" | "url" | "email" | "items" | "steps";
export type Option = { v: string; l: string; tone?: Tone };
export type Tone = "neutral" | "violet" | "cyan" | "good" | "warn" | "bad";
export type Field = {
  key: string; label: string; type: FieldType; options?: Option[]; ref?: string; refFilter?: Record<string, string>;
  required?: boolean; default?: unknown; list?: boolean; hint?: string; min?: number; max?: number; wide?: boolean;
};
export type Entity = {
  key: string; label: string; one: string; fem?: boolean; href: string; title: string; search?: string[]; sort: string; date?: string;
  empty: string; fields: Field[];
};

const o = (...xs: [string, string, Tone?][]): Option[] => xs.map(([v, l, tone]) => ({ v, l, tone }));
export const CURRENCY = o(["GTQ", "Quetzales (GTQ)"], ["USD", "Dólares (USD)"]);
export const SCOPE = o(["personal", "Personal", "violet"], ["negocio", "Negocio", "cyan"]);
const CYCLE = o(["semanal", "Semanal"], ["mensual", "Mensual"], ["anual", "Anual"]);
export const PRIORITY = o(["1", "Baja", "neutral"], ["2", "Media", "violet"], ["3", "Alta", "warn"], ["4", "Urgente", "bad"]);
export const TASK_STATUS = o(["pendiente", "Pendiente", "neutral"], ["en_progreso", "En progreso", "violet"], ["revision", "Revisión", "cyan"], ["hecha", "Hecha", "good"]);
export const STAGES = o(["nuevo", "Nuevo", "neutral"], ["contactado", "Contactado", "violet"], ["propuesta", "Propuesta", "violet"], ["negociacion", "Negociación", "cyan"], ["ganado", "Ganado", "good"], ["perdido", "Perdido", "bad"]);
const scope: Field = { key: "scope", label: "Ámbito", type: "select", options: SCOPE, default: "personal", list: true };
const currency: Field = { key: "currency", label: "Moneda", type: "select", options: CURRENCY, default: "GTQ" };
const notes: Field = { key: "notes", label: "Notas", type: "textarea", wide: true };
const tags: Field = { key: "tags", label: "Etiquetas", type: "tags", default: [] };
const client: Field = { key: "client_id", label: "Cliente", type: "ref", ref: "clients", list: true };
const day = (label = "Fecha"): Field => ({ key: "day", label, type: "date", required: true, default: "hoy", list: true });
const t = (key: string, label: string, x: Partial<Field> = {}): Field => ({ key, label, type: "text", ...x });
const E = (e: Entity) => e;

export const ENTITIES = {
  tasks: E({
    key: "tasks", label: "Tareas", one: "tarea", fem: true, href: "/tareas", title: "title", search: ["title", "notes"], sort: "due_at asc nulls last, priority desc, created_at desc", date: "due_at",
    empty: "Nada pendiente aquí. Crea la primera tarea o pídesela a NEXUS.",
    fields: [t("title", "Título", { required: true, list: true, wide: true }), { key: "status", label: "Estado", type: "select", options: TASK_STATUS, default: "pendiente", list: true },
      { key: "priority", label: "Prioridad", type: "select", options: PRIORITY, default: 2, list: true }, { key: "due_at", label: "Vence", type: "datetime", list: true },
      { key: "remind_at", label: "Recordarme", type: "datetime", hint: "Recibirás una notificación en NEXUS." }, scope, { key: "estimate_min", label: "Estimación (min)", type: "number", min: 0 },
      { key: "project_id", label: "Proyecto", type: "ref", ref: "projects", list: true }, { key: "goal_id", label: "Objetivo", type: "ref", ref: "goals" }, tags, notes],
  }),
  events: E({
    key: "events", label: "Eventos", one: "evento", href: "/calendario", title: "title", search: ["title", "description", "location"], sort: "starts_at asc", date: "starts_at", empty: "Tu calendario está libre.",
    fields: [t("title", "Título", { required: true, list: true, wide: true }), { key: "starts_at", label: "Inicio", type: "datetime", required: true, list: true }, { key: "ends_at", label: "Fin", type: "datetime", required: true, list: true },
      { key: "all_day", label: "Todo el día", type: "bool", default: false }, { key: "category", label: "Categoría", type: "select", default: "general", options: o(["general", "General", "violet"], ["trabajo", "Trabajo", "cyan"], ["personal", "Personal", "good"], ["entrega", "Entrega", "warn"]), list: true },
      t("location", "Lugar"), { key: "description", label: "Descripción", type: "textarea", wide: true }],
  }),
  notes: E({
    key: "notes", label: "Notas", one: "nota", fem: true, href: "/notas", title: "title", search: ["title", "body"], sort: "pinned desc, updated_at desc", empty: "Sin notas todavía.",
    fields: [t("title", "Título", { required: true, list: true, wide: true }), { key: "kind", label: "Tipo", type: "select", options: o(["nota", "Nota", "violet"], ["conocimiento", "Base de conocimiento", "cyan"]), default: "nota", list: true }, t("folder", "Carpeta", { list: true }), tags,
      { key: "pinned", label: "Fijada", type: "bool", default: false }, { key: "body", label: "Contenido", type: "markdown", default: "", wide: true }],
  }),
  goals: E({
    key: "goals", label: "Objetivos", one: "objetivo", href: "/metas", title: "title", search: ["title", "description"], sort: "status asc, due_on asc nulls last", date: "due_on", empty: "Define un objetivo medible y NEXUS seguirá tu avance.",
    fields: [t("title", "Objetivo", { required: true, list: true, wide: true }), { key: "area", label: "Área", type: "select", options: o(["personal", "Personal", "violet"], ["profesional", "Profesional", "cyan"], ["comercial", "Comercial", "warn"]), default: "personal", list: true },
      { key: "status", label: "Estado", type: "select", options: o(["activa", "Activa", "violet"], ["lograda", "Lograda", "good"], ["pausada", "Pausada", "neutral"]), default: "activa", list: true },
      { key: "current_value", label: "Avance actual", type: "number", default: 0, list: true }, { key: "target_value", label: "Meta", type: "number", default: 100, required: true, list: true }, { key: "start_value", label: "Punto de partida", type: "number", default: 0 },
      t("unit", "Unidad", { hint: "Q, libros, kg, clientes…" }), { key: "due_on", label: "Fecha límite", type: "date", list: true }, { key: "description", label: "Descripción", type: "textarea", wide: true }],
  }),
  habits: E({
    key: "habits", label: "Hábitos", one: "hábito", href: "/habitos", title: "name", search: ["name"], sort: "active desc, created_at asc", empty: "Empieza con un solo hábito pequeño.",
    fields: [t("name", "Hábito", { required: true, list: true, wide: true }), { key: "target_per_week", label: "Veces por semana", type: "number", min: 1, max: 7, default: 7, list: true }, { key: "active", label: "Activo", type: "bool", default: true, list: true }, { key: "description", label: "Descripción", type: "textarea", wide: true }],
  }),
  habit_logs: E({ key: "habit_logs", label: "Registros de hábitos", one: "registro", href: "/habitos", title: "day", sort: "day desc", date: "day", empty: "", fields: [{ key: "habit_id", label: "Hábito", type: "ref", ref: "habits", required: true }, day()] }),
  routines: E({
    key: "routines", label: "Rutinas", one: "rutina", fem: true, href: "/habitos", title: "name", search: ["name"], sort: "created_at asc", empty: "Crea una rutina con pasos para tu mañana o tu noche.",
    fields: [t("name", "Rutina", { required: true, list: true }), { key: "moment", label: "Momento", type: "select", options: o(["mañana", "Mañana"], ["tarde", "Tarde"], ["noche", "Noche"]), default: "mañana", list: true }, { key: "active", label: "Activa", type: "bool", default: true }, { key: "steps", label: "Pasos", type: "steps", default: [], wide: true }],
  }),
  sleep_logs: E({
    key: "sleep_logs", label: "Sueño", one: "registro de sueño", href: "/bienestar", title: "day", sort: "day desc", date: "day", empty: "Registra tus horas de sueño para ver tu patrón.",
    fields: [day(), { key: "hours", label: "Horas", type: "number", required: true, min: 0, max: 24, list: true }, { key: "quality", label: "Calidad", type: "rating", list: true }, { key: "bed_time", label: "Me acosté", type: "time" }, { key: "wake_time", label: "Me levanté", type: "time" }, notes],
  }),
  workouts: E({
    key: "workouts", label: "Entrenamientos", one: "entrenamiento", href: "/bienestar", title: "kind", search: ["kind"], sort: "day desc", date: "day", empty: "Aún no hay entrenamientos.",
    fields: [day(), t("kind", "Tipo", { required: true, list: true, hint: "Correr, pesas, fútbol…" }), { key: "minutes", label: "Minutos", type: "number", min: 1, required: true, list: true }, { key: "intensity", label: "Intensidad", type: "rating", list: true }, { key: "calories", label: "Calorías", type: "number", min: 0 }, notes],
  }),
  meals: E({
    key: "meals", label: "Alimentación", one: "comida", fem: true, href: "/bienestar", title: "description", search: ["description"], sort: "day desc, created_at desc", date: "day", empty: "Registra lo que comes, sin juicios.",
    fields: [day(), { key: "moment", label: "Momento", type: "select", options: o(["desayuno", "Desayuno"], ["almuerzo", "Almuerzo"], ["cena", "Cena"], ["refaccion", "Refacción"]), default: "almuerzo", list: true }, t("description", "Qué comiste", { required: true, list: true, wide: true }), { key: "calories", label: "Calorías", type: "number", min: 0, list: true }, { key: "water_ml", label: "Agua (ml)", type: "number", min: 0, list: true }],
  }),
  journal: E({
    key: "journal", label: "Diario", one: "entrada", fem: true, href: "/bienestar", title: "title", search: ["title", "body"], sort: "day desc, created_at desc", date: "day", empty: "Tu diario es privado. Escribe la primera entrada.",
    fields: [day(), t("title", "Título", { list: true }), { key: "body", label: "Entrada", type: "markdown", required: true, wide: true, list: true }],
  }),
  moods: E({
    key: "moods", label: "Ánimo", one: "registro de ánimo", href: "/bienestar", title: "day", sort: "day desc, created_at desc", date: "day", empty: "¿Cómo te sientes hoy?",
    fields: [day(), { key: "mood", label: "Ánimo", type: "rating", required: true, list: true }, { key: "energy", label: "Energía", type: "rating", list: true }, tags, notes],
  }),
  shopping: E({
    key: "shopping", label: "Lista de compras", one: "producto", href: "/listas", title: "name", search: ["name"], sort: "done asc, category asc nulls last, created_at asc", empty: "La lista de compras está vacía.",
    fields: [t("name", "Producto", { required: true, list: true }), t("qty", "Cantidad", { list: true }), t("category", "Sección", { list: true }), { key: "price", label: "Precio estimado", type: "money", list: true }, { key: "done", label: "Comprado", type: "bool", default: false, list: true }],
  }),
  wishlist: E({
    key: "wishlist", label: "Lista de deseos", one: "deseo", href: "/listas", title: "name", search: ["name"], sort: "status asc, priority desc, created_at desc", empty: "Guarda aquí lo que quieres comprar sin prisa.",
    fields: [t("name", "Deseo", { required: true, list: true, wide: true }), { key: "price", label: "Precio", type: "money", list: true }, currency, { key: "priority", label: "Prioridad", type: "select", options: PRIORITY, default: 2, list: true }, { key: "status", label: "Estado", type: "select", options: o(["deseado", "Deseado", "violet"], ["ahorrando", "Ahorrando", "cyan"], ["comprado", "Comprado", "good"]), default: "deseado", list: true }, { key: "url", label: "Enlace", type: "url" }, notes],
  }),
  pomodoros: E({
    key: "pomodoros", label: "Sesiones de enfoque", one: "sesión", fem: true, href: "/enfoque", title: "label", sort: "created_at desc", date: "day", empty: "Aún no hay sesiones de enfoque.",
    fields: [day(), { key: "minutes", label: "Minutos", type: "number", min: 1, max: 600, required: true, list: true }, t("label", "En qué trabajaste", { list: true }), { key: "task_id", label: "Tarea", type: "ref", ref: "tasks", list: true }],
  }),
  learning: E({
    key: "learning", label: "Aprendizaje", one: "aprendizaje", href: "/aprendizaje", title: "title", search: ["title", "notes"], sort: "status asc, updated_at desc", empty: "Agrega un curso, libro o habilidad que quieras seguir.",
    fields: [t("title", "Título", { required: true, list: true, wide: true }), { key: "kind", label: "Tipo", type: "select", options: o(["curso", "Curso"], ["libro", "Libro"], ["habilidad", "Habilidad"], ["video", "Video"]), default: "curso", list: true }, { key: "status", label: "Estado", type: "select", options: o(["en_curso", "En curso", "violet"], ["pendiente", "Pendiente", "neutral"], ["terminado", "Terminado", "good"]), default: "en_curso", list: true }, { key: "progress", label: "Progreso", type: "percent", default: 0, min: 0, max: 100, list: true }, { key: "hours", label: "Horas dedicadas", type: "number", default: 0, min: 0, list: true }, { key: "url", label: "Enlace", type: "url" }, notes],
  }),
  rewards: E({
    key: "rewards", label: "Recompensas", one: "recompensa", fem: true, href: "/progreso", title: "name", search: ["name"], sort: "claimed_at asc nulls first, cost asc", empty: "Define premios para canjear con tu experiencia.",
    fields: [t("name", "Recompensa", { required: true, list: true, wide: true }), { key: "cost", label: "Costo en XP", type: "number", min: 0, default: 100, required: true, list: true }, t("description", "Descripción", { wide: true })],
  }),
  // ── Negocio ──
  clients: E({
    key: "clients", label: "Clientes y prospectos", one: "contacto", href: "/agency?t=clientes", title: "name", search: ["name", "company", "email", "phone"], sort: "status asc, updated_at desc", empty: "Aún no hay contactos en el CRM.",
    fields: [t("name", "Nombre", { required: true, list: true }), t("company", "Empresa", { list: true }), { key: "status", label: "Estado", type: "select", options: o(["prospecto", "Prospecto", "violet"], ["activo", "Cliente activo", "good"], ["inactivo", "Inactivo", "neutral"]), default: "prospecto", list: true }, { key: "email", label: "Correo", type: "email", list: true }, t("phone", "Teléfono", { list: true }), t("source", "Origen", { hint: "Referido, Instagram, web…" }), { key: "last_contact", label: "Último contacto", type: "date", list: true }, { key: "next_followup", label: "Próximo seguimiento", type: "date", list: true }, tags, notes],
  }),
  deals: E({
    key: "deals", label: "Pipeline", one: "oportunidad", fem: true, href: "/agency?t=pipeline", title: "title", search: ["title", "notes"], sort: "expected_close asc nulls last, created_at desc", date: "expected_close", empty: "Sin oportunidades abiertas.",
    fields: [t("title", "Oportunidad", { required: true, list: true, wide: true }), client, { key: "stage", label: "Etapa", type: "select", options: STAGES, default: "nuevo", list: true }, { key: "value", label: "Valor", type: "money", default: 0, list: true }, currency, { key: "probability", label: "Probabilidad", type: "percent", min: 0, max: 100, default: 20, list: true }, { key: "expected_close", label: "Cierre esperado", type: "date", list: true }, notes],
  }),
  projects: E({
    key: "projects", label: "Proyectos", one: "proyecto", href: "/agency?t=proyectos", title: "name", search: ["name", "description"], sort: "due_on asc nulls last, created_at desc", date: "due_on", empty: "Sin proyectos en marcha.",
    fields: [t("name", "Proyecto", { required: true, list: true, wide: true }), client, { ...scope, default: "negocio" }, { key: "status", label: "Estado", type: "select", options: o(["planificado", "Planificado", "neutral"], ["en_desarrollo", "En desarrollo", "violet"], ["revision", "En revisión", "cyan"], ["entregado", "Entregado", "good"], ["pausado", "Pausado", "warn"]), default: "planificado", list: true }, { key: "progress", label: "Progreso", type: "percent", min: 0, max: 100, default: 0, list: true }, { key: "budget", label: "Presupuesto", type: "money", list: true }, { key: "starts_on", label: "Inicio", type: "date" }, { key: "due_on", label: "Entrega", type: "date", list: true }, { key: "url", label: "Sitio", type: "url" }, { key: "repo_url", label: "Repositorio", type: "url" }, { key: "description", label: "Descripción", type: "textarea", wide: true }],
  }),
  biz_docs: E({
    key: "biz_docs", label: "Documentos", one: "documento", href: "/agency?t=documentos", title: "title", search: ["title", "number"], sort: "created_at desc", date: "issued_on", empty: "Crea una propuesta, cotización, contrato o factura interna.",
    fields: [{ key: "kind", label: "Tipo", type: "select", options: o(["propuesta", "Propuesta", "violet"], ["cotizacion", "Cotización", "violet"], ["contrato", "Contrato", "cyan"], ["factura", "Factura interna", "warn"]), default: "cotizacion", required: true, list: true }, t("number", "Número", { list: true, hint: "Se genera solo si lo dejas vacío." }), t("title", "Título", { required: true, list: true, wide: true }), client, { key: "project_id", label: "Proyecto", type: "ref", ref: "projects" }, { key: "status", label: "Estado", type: "select", options: o(["borrador", "Borrador", "neutral"], ["enviado", "Enviado", "violet"], ["aceptado", "Aceptado", "good"], ["rechazado", "Rechazado", "bad"], ["pagado", "Pagado", "good"], ["vencido", "Vencido", "warn"]), default: "borrador", list: true, hint: "Al marcar una factura como pagada se registra el ingreso del negocio." }, { key: "items", label: "Conceptos", type: "items", default: [], wide: true }, currency, { key: "tax_rate", label: "Impuesto (%)", type: "number", min: 0, max: 100, default: 0 }, { key: "total", label: "Total", type: "money", list: true, hint: "Se calcula a partir de los conceptos." }, { key: "advance", label: "Anticipo", type: "money", default: 0 }, { key: "advance_paid", label: "Anticipo recibido", type: "bool", default: false, list: true }, { key: "issued_on", label: "Emisión", type: "date", default: "hoy" }, { key: "due_on", label: "Vence", type: "date", list: true }, { key: "body", label: "Términos y contenido", type: "markdown", wide: true }],
  }),
  recurring: E({
    key: "recurring", label: "Ingresos recurrentes", one: "ingreso recurrente", href: "/agency?t=recurrentes", title: "name", search: ["name"], sort: "active desc, next_charge asc nulls last", date: "next_charge", empty: "Registra mantenimientos, igualas o suscripciones de clientes.",
    fields: [t("name", "Concepto", { required: true, list: true }), client, { key: "amount", label: "Monto", type: "money", required: true, list: true }, currency, { key: "cycle", label: "Ciclo", type: "select", options: CYCLE, default: "mensual", list: true }, { key: "next_charge", label: "Próximo cobro", type: "date", list: true }, { key: "active", label: "Activo", type: "bool", default: true, list: true }],
  }),
  followups: E({
    key: "followups", label: "Seguimientos", one: "seguimiento", href: "/agency?t=seguimientos", title: "subject", search: ["subject", "notes"], sort: "done asc, due_on asc", date: "due_on", empty: "Sin seguimientos programados.",
    fields: [t("subject", "Asunto", { required: true, list: true, wide: true }), client, { key: "channel", label: "Canal", type: "select", options: o(["whatsapp", "WhatsApp"], ["llamada", "Llamada"], ["correo", "Correo"], ["reunion", "Reunión"]), default: "whatsapp", list: true }, { key: "due_on", label: "Fecha", type: "date", required: true, default: "hoy", list: true }, { key: "done", label: "Hecho", type: "bool", default: false, list: true }, notes],
  }),
  portfolio: E({
    key: "portfolio", label: "Portafolio", one: "trabajo", href: "/agency?t=portafolio", title: "title", search: ["title", "description"], sort: "delivered_on desc nulls last, created_at desc", empty: "Agrega tus mejores trabajos entregados.",
    fields: [t("title", "Trabajo", { required: true, list: true, wide: true }), { key: "url", label: "Enlace", type: "url", list: true }, { key: "image_url", label: "Imagen (URL)", type: "url" }, { key: "delivered_on", label: "Entregado", type: "date", list: true }, { key: "published", label: "Publicado", type: "bool", default: false, list: true }, tags, { key: "description", label: "Descripción", type: "textarea", wide: true }],
  }),
  // ── Finanzas ──
  transactions: E({
    key: "transactions", label: "Movimientos", one: "movimiento", href: "/finanzas?t=movimientos", title: "description", search: ["description"], sort: "day desc, created_at desc", date: "day", empty: "Registra tu primer ingreso o gasto.",
    fields: [{ key: "kind", label: "Tipo", type: "select", options: o(["gasto", "Gasto", "warn"], ["ingreso", "Ingreso", "good"], ["transferencia", "Transferencia", "neutral"]), default: "gasto", required: true, list: true }, { key: "amount", label: "Monto", type: "money", required: true, list: true }, currency, day(), t("description", "Descripción", { list: true, wide: true }), { key: "category_id", label: "Categoría", type: "ref", ref: "categories", list: true }, { key: "account_id", label: "Cuenta", type: "ref", ref: "accounts", list: true }, { key: "to_account_id", label: "Cuenta destino", type: "ref", ref: "accounts", hint: "Sólo para transferencias." }, scope, { key: "rate", label: "Tipo de cambio a GTQ", type: "number", min: 0, hint: "Vacío = usa el configurado en Ajustes." }, client, { key: "project_id", label: "Proyecto", type: "ref", ref: "projects" }],
  }),
  accounts: E({
    key: "accounts", label: "Cuentas", one: "cuenta", fem: true, href: "/finanzas?t=cuentas", title: "name", search: ["name"], sort: "archived asc, created_at asc", empty: "Agrega tu efectivo, bancos y billeteras.",
    fields: [t("name", "Cuenta", { required: true, list: true }), { key: "kind", label: "Tipo", type: "select", options: o(["efectivo", "Efectivo"], ["banco", "Banco"], ["ahorro", "Ahorro"], ["tarjeta", "Tarjeta de crédito"], ["billetera", "Billetera digital"]), default: "banco", list: true }, scope, currency, { key: "opening_balance", label: "Saldo inicial", type: "money", default: 0, list: true }, { key: "archived", label: "Archivada", type: "bool", default: false }],
  }),
  categories: E({
    key: "categories", label: "Categorías", one: "categoría", fem: true, href: "/finanzas?t=cuentas", title: "name", search: ["name"], sort: "kind asc, name asc", empty: "Sin categorías.",
    fields: [t("name", "Categoría", { required: true, list: true }), { key: "kind", label: "Tipo", type: "select", options: o(["gasto", "Gasto", "warn"], ["ingreso", "Ingreso", "good"]), default: "gasto", list: true }, { key: "keywords", label: "Palabras clave", type: "tags", default: [], list: true, hint: "NEXUS las usa para clasificar lo que dictas." }],
  }),
  debts: E({
    key: "debts", label: "Deudas y cobros", one: "deuda", fem: true, href: "/finanzas?t=deudas", title: "name", search: ["name", "counterparty"], sort: "status asc, next_due asc nulls last", date: "next_due", empty: "Sin deudas ni dinero por cobrar.",
    fields: [t("name", "Nombre", { required: true, list: true }), { key: "kind", label: "Tipo", type: "select", options: o(["bancaria", "Deuda bancaria", "warn"], ["personal", "Deuda personal", "warn"], ["por_cobrar", "Por cobrar", "good"]), default: "bancaria", list: true }, t("counterparty", "Con quién", { list: true }), { key: "principal", label: "Monto original", type: "money", required: true }, { key: "balance", label: "Saldo actual", type: "money", required: true, list: true }, currency, { key: "interest_rate", label: "Interés anual (%)", type: "number", min: 0, list: true }, { key: "installment", label: "Cuota", type: "money", list: true }, { key: "next_due", label: "Próximo vencimiento", type: "date", list: true }, scope, { key: "status", label: "Estado", type: "select", options: o(["activa", "Activa", "violet"], ["pagada", "Saldada", "good"]), default: "activa", list: true }, notes],
  }),
  debt_payments: E({ key: "debt_payments", label: "Abonos", one: "abono", href: "/finanzas?t=deudas", title: "day", sort: "day desc", date: "day", empty: "Sin abonos.", fields: [{ key: "debt_id", label: "Deuda", type: "ref", ref: "debts", required: true, list: true }, { key: "amount", label: "Monto", type: "money", required: true, list: true }, day(), notes] }),
  budgets: E({
    key: "budgets", label: "Presupuestos", one: "presupuesto", href: "/finanzas?t=presupuestos", title: "category_id", sort: "created_at asc", empty: "Pon un límite mensual a una categoría.",
    fields: [{ key: "category_id", label: "Categoría", type: "ref", ref: "categories", refFilter: { kind: "gasto" }, required: true, list: true }, { key: "amount", label: "Límite mensual (GTQ)", type: "money", required: true, list: true }, scope],
  }),
  savings: E({
    key: "savings", label: "Metas de ahorro", one: "meta de ahorro", fem: true, href: "/finanzas?t=ahorro", title: "name", search: ["name"], sort: "due_on asc nulls last", date: "due_on", empty: "¿Para qué quieres ahorrar?",
    fields: [t("name", "Meta", { required: true, list: true, wide: true }), { key: "target", label: "Objetivo", type: "money", required: true, list: true }, { key: "saved", label: "Ahorrado", type: "money", default: 0, list: true }, currency, { key: "due_on", label: "Fecha límite", type: "date", list: true }],
  }),
  subscriptions: E({
    key: "subscriptions", label: "Suscripciones", one: "suscripción", fem: true, href: "/finanzas?t=suscripciones", title: "name", search: ["name"], sort: "active desc, next_charge asc nulls last", date: "next_charge", empty: "Registra lo que se cobra solo cada mes.",
    fields: [t("name", "Servicio", { required: true, list: true }), { key: "amount", label: "Monto", type: "money", required: true, list: true }, currency, { key: "cycle", label: "Ciclo", type: "select", options: CYCLE, default: "mensual", list: true }, { key: "next_charge", label: "Próximo cobro", type: "date", list: true }, scope, { key: "active", label: "Activa", type: "bool", default: true, list: true }],
  }),
  assets: E({
    key: "assets", label: "Bienes e inversiones", one: "bien", href: "/finanzas?t=patrimonio", title: "name", search: ["name"], sort: "value desc", empty: "Agrega bienes para calcular tu patrimonio neto.",
    fields: [t("name", "Bien", { required: true, list: true }), { key: "kind", label: "Tipo", type: "select", options: o(["bien", "Bien"], ["vehiculo", "Vehículo"], ["inmueble", "Inmueble"], ["inversion", "Inversión"], ["equipo", "Equipo"]), default: "bien", list: true }, { key: "value", label: "Valor estimado", type: "money", required: true, list: true }, currency, scope],
  }),
} satisfies Record<string, Entity>;

export type EntityKey = keyof typeof ENTITIES;
export const isEntity = (k: string): k is EntityKey => Object.hasOwn(ENTITIES, k);
export const entity = (k: EntityKey): Entity => ENTITIES[k];
export const optionOf = (f: Field | undefined, v: unknown) => f?.options?.find((x) => x.v === String(v));
