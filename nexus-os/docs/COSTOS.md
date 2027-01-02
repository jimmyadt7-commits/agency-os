# Costos operativos estimados

Precios de referencia de diciembre de 2026 en los modelos de Claude. Para los demás servicios revisa el precio vigente antes de contratar.

| Concepto | Costo |
|---|---|
| Código y bibliotecas | Q0, código abierto |
| PostgreSQL y aplicación en tu computadora | Q0, más electricidad |
| Tailscale, plan personal | Q0 |
| Túnel de Cloudflare (alternativa) | Q0; el dominio es aparte |
| Supabase | Q0 dentro del plan gratuito, que pausa proyectos inactivos |
| Motor local del asistente | Q0 |
| Ollama | Q0, necesita memoria y preferiblemente GPU |
| Google, Notion, GitHub, Telegram | Q0 para uso personal |
| Spotify | Requiere Premium para controlar la reproducción |
| ElevenLabs, WhatsApp, Metricool con API | De pago o con cuotas |

## IA en la nube

Una consulta con herramientas suele usar unos 6,000 tokens de entrada y 600 de salida. Es una estimación, no una medición. NEXUS muestra el consumo real.

| Modelo | USD por millón (entrada / salida) | Por consulta | 20 al día, un mes |
|---|---|---|---|
| Claude Haiku 5.5 | 0.10 / 0.50 | US$0.0009 | US$0.54 (≈Q4) |
| Claude Sonnet 5.6 | 2 / 10 | US$0.018 | US$10.80 (≈Q83) |
| Claude Opus 5.6 | 4 / 20 | US$0.036 | US$21.60 (≈Q166) |

Conversión a Q7.70 por dólar. Puedes fijar un límite mensual general, por proveedor y por agente. Al alcanzarlo, NEXUS vuelve al motor local en lugar de seguir gastando.
