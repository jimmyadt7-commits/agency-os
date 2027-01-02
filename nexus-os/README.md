# NEXUS OS

Sistema operativo personal privado: agenda, finanzas, Agency OS, hábitos, un asistente con voz, siete agentes que trabajan en segundo plano y automatizaciones visuales. Una sola cuenta, en español, zona `America/Guatemala`, quetzales y dólares.

Es independiente del resto de este repositorio. No lee ni modifica tu Agency OS existente salvo que configures el conector, que sólo hace lecturas.

## Instalar en tu computadora

Sólo necesitas [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Descarga el proyecto: [archivo ZIP](https://github.com/jimmyadt7-commits/agency-os/archive/refs/heads/claude/blissful-ritchie-4phkwv.zip). Descomprímelo y abre la carpeta `nexus-os`.
2. **Windows:** doble clic en `INSTALAR.cmd`. Si Windows pregunta, elige «Más información» y «Ejecutar de todas formas». **macOS o Linux:** `sh instalar.sh`.
3. Se abre <http://localhost:3000>. Crea tu cuenta.

Guarda una copia del archivo `.env` en un lugar seguro. Contiene `NEXUS_MASTER_KEY`: sin ella no se abren las credenciales guardadas ni los respaldos.

Para que arranque solo, activa en Docker Desktop **Settings › General › Start Docker Desktop when you sign in**.

### Usarlo en el teléfono

1. Crea una cuenta gratuita en [Tailscale](https://login.tailscale.com). En su consola, sección **DNS**, activa **MagicDNS** y **HTTPS Certificates**.
2. En la computadora: doble clic en `TELEFONO.cmd` (o `sh telefono.sh`) y abre el enlace que aparece para entrar.
3. En el teléfono instala Tailscale, entra con la misma cuenta y abre la dirección `https://nexus.….ts.net` que te mostró el paso 2.
4. En Chrome, menú **Instalar aplicación**.

Sólo tus dispositivos llegan a esa dirección; no queda publicada en internet. La computadora debe estar encendida. Hazlo antes de registrar passkeys, porque quedan ligadas a la dirección.

### Desarrollo

```bash
npm install
npm run setup
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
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
