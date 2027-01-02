# NEXUS OS

Sistema operativo personal privado: agenda, finanzas, Agency OS, hábitos, un asistente con voz, siete agentes que trabajan en segundo plano y automatizaciones visuales. Una sola cuenta, en español, zona `America/Guatemala`, quetzales y dólares.

Es independiente del resto de este repositorio. No lee ni modifica tu Agency OS existente salvo que configures el conector, que sólo hace lecturas.

## Instalar en tu computadora

Necesitas [Docker Desktop](https://www.docker.com/products/docker-desktop/) y Node.js 22 o superior.

```bash
cd nexus-os
npm run setup                  # crea .env con claves aleatorias
docker compose up -d --build   # base de datos y aplicación
```

Abre <http://localhost:3000> y crea tu cuenta. Guarda `NEXUS_MASTER_KEY` (está en `.env`) en un lugar seguro: sin ella no se abren las credenciales guardadas ni los respaldos.

Para instalarla como aplicación en Windows o Android, usa «Instalar» en el menú del navegador. En el teléfono hace falta una dirección `https`: mira [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

### Desarrollo

```bash
npm install
npm run setup
docker compose up -d db        # o tu propio PostgreSQL 15+ con pgvector
npm run db:migrate
npm run dev
```

| Orden | Qué hace |
|---|---|
| `npm run check` | tipos y pruebas |
| `npm test` | pruebas unitarias y de base de datos (usa `TEST_DATABASE_URL`) |
| `npm run e2e` | navegador real contra una instalación limpia |
| `npm run worker` | cola en un proceso aparte (con `NEXUS_INLINE_WORKER=0`) |
| `npm run db:docs` | regenera `docs/ESQUEMA.md` desde la base |

## Primeros pasos

1. **Ajustes › Seguridad**: agrega una passkey.
2. **Finanzas › Cuentas**: registra tus cuentas con su saldo inicial. Nada viene precargado.
3. **Ajustes › Modelos y costos**: conecta un proveedor de IA y fija un presupuesto. Sin proveedor, NEXUS usa un motor local gratuito que entiende órdenes frecuentes, pero no conversa ni analiza imágenes.
4. **Integraciones**: cada tarjeta explica qué credencial pide. [docs/INTEGRACIONES.md](docs/INTEGRACIONES.md) las resume.
5. **Dispositivos › Vincular equipo**: ejecuta el agente local que te indica la pantalla.

Para explorar sin escribir datos reales, entra a **Ajustes › Datos › Modo demostración**. Son datos ficticios, en un espacio separado por la base de datos.

## Atajos

`Ctrl K` buscar y mandar · `Ctrl J` asistente · `Ctrl B` barra lateral

Los selectores de fecha usan el formato del idioma de tu navegador: con español se ven como DD/MM/AAAA, igual que el resto de la interfaz.

## Documentación

[Arquitectura](docs/ARQUITECTURA.md) · [Seguridad](docs/SEGURIDAD.md) · [Integraciones](docs/INTEGRACIONES.md) · [Despliegue](docs/DESPLIEGUE.md) · [Costos](docs/COSTOS.md) · [Esquema](docs/ESQUEMA.md) · [Pruebas](docs/PRUEBAS.md) · [Avance](TASKS.md)
