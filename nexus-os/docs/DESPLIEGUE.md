# Despliegue

Nada de esto se ha ejecutado en tus cuentas.

## Opción recomendada: tu computadora y un túnel (Q0)

1. `npm run setup && docker compose up -d --build`
2. En Cloudflare, con un dominio tuyo: **Zero Trust › Networks › Tunnels**, crea un túnel. Agrega un nombre público, por ejemplo `nexus.tudominio.com`, que apunte a `http://app:3000`.
3. En `.env` pon `APP_URL=https://nexus.tudominio.com` y `CLOUDFLARE_TUNNEL_TOKEN=…`
4. `docker compose --profile tunel up -d`

El túnel sale de tu equipo: no abres puertos en el router y n8n u Ollama siguen siendo privados. Tu computadora debe estar encendida. Para una segunda barrera, agrega una política de Cloudflare Access con tu correo; en ese caso excluye `/api/hooks/*` y `/api/devices/ingest`, que usan su propia clave.

Cambiar `APP_URL` después de registrar passkeys obliga a registrarlas de nuevo, porque quedan ligadas al dominio.

## Siempre encendido: servidor con Docker y Supabase

1. Crea un proyecto **nuevo** de Supabase, sólo para NEXUS. No uses uno existente.
2. `DATABASE_URL`: cadena **Session pooler** (puerto 5432). El modo *transaction* no admite los avisos en tiempo real.
3. En el servidor define además `NEXUS_MASTER_KEY`, `APP_URL`, `NEXUS_SETUP_TOKEN` y `NEXUS_BACKUP_DIR` en un disco persistente.
4. Despliega el `Dockerfile`. Aplica las migraciones al arrancar.

Las migraciones sólo crean el esquema `nexus` y el rol `nexus_app`.

Si el servicio se duerme sin visitas, un programador externo puede llamar cada minuto a `POST /api/cron` con `Authorization: Bearer NEXUS_CRON_SECRET`.

## Por qué no Cloudflare Workers directamente

Workers no comparte conexiones de PostgreSQL entre peticiones, y NEXUS mantiene una para tiempo real. Además, verificar la contraseña con scrypt supera el tiempo de CPU del plan gratuito. El túnel da el mismo resultado sin costo y sin debilitar la seguridad.

## Actualizar

```bash
git pull && docker compose up -d --build
```

## Recuperar

Instala con la **misma** `NEXUS_MASTER_KEY`, crea la cuenta y usa **Ajustes › Datos › Restaurar archivo** con un respaldo `.nxb` descargado antes. Vuelven tus datos y las credenciales de las integraciones; las passkeys se registran de nuevo.
