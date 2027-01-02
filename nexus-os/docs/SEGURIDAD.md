# Seguridad

| Riesgo | Control |
|---|---|
| Acceso ajeno | Una sola cuenta. Contraseña con scrypt, passkeys, límite de 12 intentos cada 15 minutos. En un servidor público, crear la cuenta exige `NEXUS_SETUP_TOKEN` |
| Robo de sesión | Cookie `httpOnly`, `SameSite=Lax` y `__Host-` con HTTPS. En la base sólo se guarda su huella. Puedes cerrar sesiones desde Ajustes |
| Peticiones falsas | Toda escritura valida el origen. Política de contenido con `nonce`; la página no puede incrustarse |
| Mezcla de datos | RLS por persona y por espacio real o de demostración, con un rol de base de datos que no puede leer identidades ni alterar la auditoría |
| Claves expuestas | AES-256-GCM con contexto por registro. El navegador nunca recibe una clave guardada; la exportación las excluye |
| Instrucciones ocultas en correos, webs o documentos | El contenido externo se delimita como datos. Después de leerlo, toda escritura de esa conversación pide aprobación |
| Acciones sensibles | Enviar, ejecutar flujos de n8n y eliminar siempre crean una aprobación que se decide una sola vez y caduca |
| Agentes con exceso de permisos | Lista de herramientas por agente, comprobada en el servidor |
| Acceso a la red interna | Las direcciones que propone un modelo o una web no pueden apuntar a redes privadas, ni por redirección |
| Equipos locales | El agente sólo envía métricas. No abre puertos ni acepta órdenes |
| Pérdida de datos | Respaldo diario cifrado, descarga, restauración y exportación en JSON |

## Lo que debes cuidar

- `NEXUS_MASTER_KEY`: guárdala fuera del servidor. No tiene recuperación.
- Los respaldos se guardan en el mismo equipo. Descarga una copia de vez en cuando.
- El dictado usa el reconocimiento de voz de tu navegador. En Chrome y Edge el audio se procesa en servidores de Google o Microsoft.
- Con un proveedor de IA externo, lo que escribes y los datos que consulta el asistente se envían a ese proveedor. Con Ollama se quedan en tu equipo.
- Una automatización también se detiene en Aprobaciones antes de enviar mensajes al exterior.
