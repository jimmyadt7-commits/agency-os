#!/bin/bash
# cola de render: N procesos independientes, un video cada uno (rinde más que un navegador con varias pestañas)
# uso: scripts/cola.sh carpeta_mudos carpeta_audio "v30 v26 v29" [N]
cd "$(dirname "$0")/.."; O=$1; A=$2; N=${4:-4}; mkdir -p "$O"
export AOS_BD=$(node scripts/render.mjs paquete x | tail -1)
export O A
echo $3 | tr ' ' '\n' | xargs -P "$N" -I{} bash -c '
 if [ ! -s "$O/{}.mp4" ]; then node scripts/render.mjs video {} "$O" 1 >"$O/{}.log" 2>&1; fi
 if [ -s "$O/{}.mp4" ]; then python3 scripts/final.py "$O" "$A" {} >>"$O/hechos.txt" 2>&1; else echo "FALLO {}" >>"$O/hechos.txt"; tail -3 "$O/{}.log" >>"$O/hechos.txt"; fi'
echo FIN >>"$O/hechos.txt"
