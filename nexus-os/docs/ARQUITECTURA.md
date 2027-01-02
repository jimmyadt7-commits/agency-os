# Arquitectura

```
Navegador / PWA ──HTTPS──► Next.js (páginas + API) ──► PostgreSQL, esquema privado «nexus»
      ▲                         │  ▲                        │  tablas con RLS, cola, pgvector
      └── SSE /api/stream ◄─────┘  └── pg_notify ◄──────────┘
Agente local ──métricas──► /api/devices/ingest      Trabajador ◄── cola de trabajos
```

| Parte | Dónde | Notas |
|---|---|---|
| Interfaz | `src/app`, `src/components` | React 19, Tailwind 4, Motion, GSAP, React Three Fiber, React Flow, Recharts |
| Entidades | `src/lib/entities.ts` | Una definición por módulo genera formulario, lista, validación y API |
| Datos | `src/lib/data.ts`, `src/lib/db.ts` | `as(ctx, …)` abre una transacción con el rol `nexus_app`, la persona y el espacio activo |
| Asistente | `src/lib/ai` | `engine.ts` ciclo de herramientas, `local.ts` motor sin IA, `tools.ts` herramientas y permisos, `memory.ts` memoria |
| Agentes | `src/lib/agents.ts` | Tareas en cola con presupuesto, registro y memoria propios |
| Automatizaciones | `src/lib/automation` | Grafo de nodos, horarios, reintentos desde el paso fallido |
| Integraciones | `src/lib/integrations` | Catálogo, OAuth con PKCE, prueba, sincronización y desconexión |
| Trabajador | `src/lib/worker.ts` | `FOR UPDATE SKIP LOCKED`: varios procesos no duplican trabajos |

## Decisiones

- **PostgreSQL directo en vez del SDK de Supabase.** Funciona igual en Docker y en Supabase. El esquema `nexus` no se expone por la API pública de Supabase.
- **Tiempo real con `LISTEN/NOTIFY` y SSE.** No exige un servicio adicional.
- **Autenticación propia.** Es una instalación de una sola persona. Evita depender de un tercero y permite passkeys en local.
- **Phosphor en lugar de Lucide.** Lucide sólo tiene trazos y el diseño pide iconos blancos sólidos.
- **Motor local antes que error.** Sin proveedor o sin presupuesto, las órdenes frecuentes siguen funcionando y cuestan cero. Cada respuesta indica qué motor la generó.
- **Pagos como registro.** NEXUS anota que pagaste o cobraste. No tiene conexión bancaria.

## Agregar un módulo

Crea la tabla en una migración nueva de `db/migrations`, agrega la entidad en `entities.ts` y usa `<Records k="…" />` en una página. La búsqueda, los permisos, el respaldo y la exportación la incluyen sin más código.
