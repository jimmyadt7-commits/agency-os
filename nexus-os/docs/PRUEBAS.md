# Resultados de pruebas

Ejecutadas en Linux el 01/01/2027, sobre la compilación de producción.

| Prueba | Resultado |
|---|---|
| Tipos (`tsc --noEmit`) | sin errores |
| Unitarias y de base de datos (`npm test`) | 61 de 61 |
| Extremo a extremo con Chromium (`npm run e2e`) | 36 de 36 |
| Las mismas 36 en Docker, instalado desde un clon limpio | 36 de 36 |
| `INSTALAR.cmd` y `TELEFONO.cmd` en el intérprete de Wine, con Docker simulado | orden correcto, también ante fallos |
| `instalar.sh` y `telefono.sh` con Docker, y un segundo dispositivo en la red privada | sesión, escritura y avisos en vivo |
| Reinicio de los contenedores | conserva datos y conexión |
| Clima de Cobán y tipo de cambio del Banco de Guatemala | datos reales recibidos |
| Instalación pública simulada | rechaza el código incorrecto; cookie `Secure` y HSTS activos |

Las pruebas de extremo a extremo cubren: creación de la cuenta, passkey con autenticador virtual, las ocho frases de ejemplo del asistente, tareas y Kanban, pagos de deudas, exportación a Excel y PDF, aprobaciones, automatizaciones, tareas de agentes, separación de la demostración, respaldo y restauración, agente local, límite de intentos, origen cruzado y funcionamiento sin conexión.

## Repetirlas

```bash
npm run check
BASE=http://localhost:3000 NEXUS_CRON_SECRET=… AGENT=1 npm run e2e   # sólo sobre una instalación vacía
```

## Lo que no se ha probado

- **Integraciones con cuentas reales.** Faltan credenciales. GitHub, Google, Telegram, Agency OS y los modelos de IA se probaron contra servidores simulados; el resto no se ha ejecutado.
- **Conversación con un modelo de IA real**, su calidad y su costo.
- **Dictado y voz** con micrófono y altavoz físicos.
- **Passkeys** con Windows Hello o huella de Android, e instalación como aplicación en esos equipos.
- **Agente local en Windows y macOS.** En Linux sí envió métricas reales.
- **Los instaladores en un Windows real** con Docker Desktop.
- **Tailscale con una cuenta real.** La red se probó con Headscale, un servidor compatible, y con un certificado de prueba.
- **El túnel de Cloudflare y Supabase en la nube.** La configuración es válida, pero no se ha desplegado.
