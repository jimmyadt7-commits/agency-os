# Avance de la campaña

## Estado

| Etapa | Estado |
|---|---|
| Investigación e inventario | Terminado |
| 30 guiones, copys, variantes A/B y calendario | Terminado (en local, no se publican en este repositorio) |
| 30 videos animados en código | Terminado |
| Música, efectos y voz de los 30 | Terminado |
| Logo real de Agency OS en todos los videos | Aplicado el 26 de diciembre de 2026 |
| Renders finales sin voz (31) | Terminado el 27 de diciembre de 2026 |
| Control de calidad de cada MP4 sin voz | Terminado |
| Portadas (31) | Terminado |
| Adaptaciones 4:5 (03, 10, 26, 29, 30, 31) y 16:9 (30) | Terminado |
| Versiones con voz | Solo el 31; las demás esperan el plan de ElevenLabs con licencia comercial |

## Decisiones

- **Logo:** se usa la "A" con flecha que envió Jimmy, vectorizada. Reemplazó a un cuadro provisional con las letras OS.
- **Real o conceptual:** solo Zarita DJ se presenta como sitio real publicado. Las identidades de panadería se muestran como diseño de identidad. Todo lo demás lleva la etiqueta de proyecto conceptual o demostración.
- **Contactos:** salen de `contact-config.json`. Facebook y TikTok no aparecen porque no se verificó su usuario.
- **Costo adicional:** Q0. La música y el 3D se generaron con herramientas libres; la voz, con créditos gratuitos.
- **Repositorio público:** aquí van el código y la documentación. Los videos, capturas de clientes y la estrategia quedan fuera.

## Cómo volver a renderizar

```bash
cd 12-Proyectos-Editables/agency-os-reels
npm install
node scripts/meta.mjs                                   # tiempos y guion a cues.json
TTS_DIR=<modelos> python3 scripts/audio.py cues.json <audio>
scripts/cola.sh <mudos> <audio> "v30 v26 v29" 4         # render, unión y revisión técnica
```

Las poses 3D (`public/atlas`) se generan con `04-Motion-Graphics/blender` y se convierten con `scripts/atlas.py`.

## Voz de la campaña
- Voz elegida: David con acento latino neutro (ElevenLabs). Los 30 textos están listos en `09-Audio/voz/locuciones-david.json`.
- Pendiente: grabar las 30 locuciones cuando haya un plan de ElevenLabs con licencia comercial, y volver a mezclar con `scripts/voz_externa.py`.
- Las versiones con la voz anterior, ya descartada, están en `con-voz/_voz-anterior-no-publicar`: no publicarlas.
