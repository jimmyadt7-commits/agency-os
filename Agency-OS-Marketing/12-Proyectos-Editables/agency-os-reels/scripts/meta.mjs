// extrae los datos de cada video (tiempos, música, efectos y locución) a cues.json
import esbuild from 'esbuild';import fs from 'fs';
await esbuild.build({entryPoints:['src/videos/index.ts'],bundle:true,format:'cjs',platform:'node',outfile:'/tmp/aos-meta.cjs',loader:{'.json':'json'},logLevel:'error',jsx:'automatic'});
const {createRequire}=await import('module');const {VIDEOS}=createRequire(import.meta.url)('/tmp/aos-meta.cjs');
fs.writeFileSync('cues.json',JSON.stringify(VIDEOS.map(v=>({...v.meta,dur:v.meta.bars*240/v.meta.bpm})),null,1));console.log(VIDEOS.map(v=>`${v.meta.id} ${(v.meta.bars*240/v.meta.bpm).toFixed(1)}s`).join('  '));
