# Despliegue

Nada de esto se ha ejecutado en tus cuentas.

## Opción recomendada: tu computadora y Tailscale (Q0)

Pasos en el [README](../README.md#usarlo-en-el-teléfono). No necesita dominio ni instalar Tailscale en la computadora: corre como un contenedor más.

- `TELEFONO.cmd` conecta el contenedor a tu red, publica NEXUS sólo dentro de ella y ajusta `APP_URL` en `.env`. Puedes repetirlo sin perder datos.
- En la computadora, `http://localhost:3000` sigue funcionando. Tendrás que iniciar sesión otra vez.
- El nombre `nexus.….ts.net` aparece en los registros públicos de certificados, aunque nadie fuera de tu red puede abrirlo.
- Las claves de los dispositivos de Tailscale caducan. Para no repetir el paso, abre el equipo `nexus` en la consola y elige **Disable key expiry**.
- Los webhooks que vienen de internet no llegan por esta vía. Las automatizaciones por horario, sí.
- Para dejar de usarlo: `docker compose --profile telefono down telefono`, y en `.env` vuelve a `APP_URL=http://localhost:3000` y quita `COMPOSE_PROFILES`.

## Pública, con tu dominio: túnel de Cloudflare (Q0 más el dominio)

1. En Cloudflare: **Zero Trust › Networks › Tunnels**, crea un túnel. Agrega un nombre público, por ejemplo `nexus.tudominio.com`, que apunte a `http://app:3000`.
2. En `.env` pon `APP_URL=https://nexus.tudominio.com`, `CLOUDFLARE_TUNNEL_TOKEN=…` y `COMPOSE_PROFILES=tunel`.
3. `docker compose up -d`

No abres puertos en el router y n8n u Ollama siguen siendo privados. Como la dirección es pública, agrega una política de Cloudflare Access con tu correo y excluye `/api/hooks/*` y `/api/devices/ingest`, que usan su propia clave.

Cambiar `APP_URL` después de registrar passkeys obliga a registrarlas de nuevo.

## Siempre encendido: servidor con Docker y Supabase

1. Crea un proyecto **nuevo** de Supabase, sólo para NEXUS. No uses uno existente.
2. `DATABASE_URL`: cadena **Session pooler** (puerto 5432). El modo *transaction* no admite los avisos en tiempo real.
3. En el servidor define además `NEXUS_MASTER_KEY`, `APP_URL`, `NEXUS_SETUP_TOKEN` y `NEXUS_BACKUP_DIR` en un disco persistente.
4. Despliega el `Dockerfile`. Aplica las migraciones al arrancar.

Las migraciones sólo crean el esquema `nexus` y el rol `nexus_app`.

Si el servicio se duerme sin visitas, un programador externo puede llamar cada minuto a `POST /api/cron` con `Authorization: Bearer NEXUS_CRON_SECRET`.

## Por qué no Cloudflare Workers directamente

Workers no comparte conexiones de PostgreSQL entre peticiones, y NEXUS mantiene una para tiempo real. Además, verificar la contraseña con scrypt supera el tiempo de CPU del plan gratuito. Con Tailscale o el túnel obtienes el mismo resultado sin costo y sin debilitar la seguridad.

## Actualizar

Descarga el ZIP nuevo, copia dentro tu archivo `.env` y ejecuta otra vez el instalador. Los datos viven en volúmenes de Docker, no en la carpeta. Con git: `git pull && docker compose up -d --build`.

## Recuperar

Instala con la **misma** `NEXUS_MASTER_KEY`, crea la cuenta y usa **Ajustes › Datos › Restaurar archivo** con un respaldo `.nxb` descargado antes. Vuelven tus datos y las credenciales de las integraciones; las passkeys se registran de nuevo.
