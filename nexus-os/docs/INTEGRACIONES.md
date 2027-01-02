# Integraciones

El estado sólo pasa a **conectado** cuando el servicio responde a una petición real. Todas se configuran en **Integraciones**; las credenciales se cifran y no van en `.env`.

Para OAuth registra esta URL de retorno: `APP_URL/api/integrations/callback`.

| Servicio | Credencial | Qué hace hoy |
|---|---|---|
| Gmail | OAuth de Google | Sincroniza correos importantes; envía con aprobación |
| Google Calendar, Drive, Contacts | El mismo OAuth | Eventos, archivos recientes, contactos. Sólo lectura |
| Notion | Token de integración interna | Páginas compartidas. Sólo lectura |
| GitHub | Token detallado, lectura de Metadata | Repositorios y actividad |
| Spotify | OAuth, app en developer.spotify.com | Reproductor. Controlarlo exige Premium; en local usa `127.0.0.1` en `APP_URL` |
| Telegram | Token de @BotFather y chat ID | Avisos y mensajes aprobados |
| WhatsApp | Cloud API de Meta | Mensajes aprobados. Meta puede cobrar por conversación |
| n8n | Dirección y API key | Lista flujos y los ejecuta con aprobación |
| Cloudflare | Token de lectura de Workers | Lista Workers |
| Supabase | Token personal de permisos limitados | Estado de proyectos |
| Agency OS | URL y clave de lectura de tu base actual | Cuenta y muestra registros. Sólo emite `GET` |
| Metricool | User ID y token (plan con API) | Marcas |
| ElevenLabs | API key | Voz de las respuestas. Consume créditos |
| ComfyUI | Dirección | Estado del servidor |
| Búsqueda web | SearXNG propio, Tavily o Firecrawl | Investigación de ORACLE |

Clima (Open-Meteo) y tipo de cambio (Banco de Guatemala) no piden clave.

## Estado al entregar

Ninguna está conectada, porque todas piden credenciales tuyas. Las pruebas automáticas usan servidores simulados para GitHub, Google, Telegram, Agency OS y los modelos de IA. Las demás siguen la documentación oficial, pero no se han ejecutado contra el servicio real.

## Servicios en tu computadora con Docker

Dentro del contenedor, `127.0.0.1` es el propio contenedor. Usa `http://host.docker.internal:5678` para n8n y `http://host.docker.internal:11434/v1` para Ollama. En Linux, además, Ollama debe escuchar en la red de Docker (`OLLAMA_HOST=0.0.0.0` con el cortafuegos cerrado hacia afuera).
