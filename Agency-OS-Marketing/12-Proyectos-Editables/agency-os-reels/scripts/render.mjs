// uso: node scripts/render.mjs hoja  v30[,v26] t1,t2,...|cada:N  salida.jpg     (hoja de contacto)
//      node scripts/render.mjs video v30[,v26][-45] carpeta [conc]              (MP4 sin audio)
//      node scripts/render.mjs portada v30:4.2[,...] carpeta
import {bundle} from '@remotion/bundler';import {renderMedia,renderStill,selectComposition,openBrowser} from '@remotion/renderer';import path from 'path';import fs from 'fs';import {execFileSync} from 'child_process';
const [,,mode,ids,a,b,c]=process.argv;const X='/opt/pw-browsers/chromium';const browserExecutable=fs.existsSync(X)?X:undefined;const root=path.resolve('.');
const hash=execFileSync('bash',['-c','(find src -type f -exec md5sum {} +; ls -R public) | md5sum']).toString().slice(0,10);const bd=process.env.AOS_BD||`/tmp/aos-bundle-${hash}`;
const serveUrl=fs.existsSync(bd+'/index.html')?bd:await bundle({entryPoint:path.join(root,'src/Root.tsx'),outDir:bd,symlinkPublicDir:true});
const chromiumOptions={gl:'swangle',chromeMode:'chrome-for-testing'};delete chromiumOptions.chromeMode;const co={serveUrl,browserExecutable,chromiumOptions:{gl:null},chromeMode:'headless-shell',logLevel:'error',timeoutInMilliseconds:60000};
if(mode==='paquete'){console.log(bd);process.exit(0);}
if(mode==='hoja'){const id=ids;const comp=await selectComposition({...co,id});const D=comp.durationInFrames/60;const ts=a.startsWith('cada:')?Array.from({length:Math.floor(D/+a.slice(5))},(_,i)=>(i+.5)*+a.slice(5)):a.split(',').map(Number);const dir=fs.mkdtempSync('/tmp/hoja-');const br=await openBrowser('chrome',{browserExecutable,chromiumOptions:{gl:null},chromeMode:'headless-shell'});let k=0;await Promise.all([0,1,2].map(async()=>{while(k<ts.length){const i=k++;await renderStill({...co,composition:comp,puppeteerInstance:br,frame:Math.min(comp.durationInFrames-1,Math.round(ts[i]*60)),output:`${dir}/${String(i).padStart(3,'0')}.jpeg`,imageFormat:'jpeg',jpegQuality:88,scale:.5,onBrowserLog:l=>l.type==='error'&&console.log(l.text)});}}));await br.close({silent:true});
 execFileSync('python3',['-I','-c',`
import sys,glob
from PIL import Image,ImageDraw
d,o,ts=sys.argv[1],sys.argv[2],sys.argv[3].split(',');F=sorted(glob.glob(d+'/*.jpeg'));w=int(sys.argv[4]);I=[Image.open(f) for f in F];h=I[0].height*w//I[0].width;C=min(len(F),max(1,1960//(w+6)));R=-(-len(F)//C);S=Image.new('RGB',(C*(w+6),R*(h+6)),(70,70,80))
for i,m in enumerate(I):
  x,y=i%C*(w+6),i//C*(h+6);S.paste(m.resize((w,h),Image.LANCZOS),(x,y));ImageDraw.Draw(S).text((x+4,y+3),ts[i],fill=(255,255,0))
S.save(o,quality=88)`,dir,b,ts.map(t=>t.toFixed(2)).join(','),c||'240']);console.log('ok',ts.length);}
else if(mode==='video'){fs.mkdirSync(a,{recursive:true});for(const id of ids.split(',')){const t0=Date.now();const comp=await selectComposition({...co,id});await renderMedia({...co,composition:comp,codec:'h264',crf:16,x264Preset:'medium',pixelFormat:'yuv420p',colorSpace:'bt709',imageFormat:'jpeg',jpegQuality:95,muted:true,concurrency:+(b||4),outputLocation:`${a}/${id}.mp4`,overwrite:true,onProgress:({renderedFrames:r})=>{if(r%30===0)fs.writeFileSync(`${a}/${id}.txt`,`${r}/${comp.durationInFrames} ${((Date.now()-t0)/1000).toFixed(0)}s`);}});console.log(id,comp.durationInFrames,'cuadros',((Date.now()-t0)/1000).toFixed(0)+'s');}}
else for(const q of ids.split(',')){const [id,t]=q.split(':');const comp=await selectComposition({...co,id});await renderStill({...co,composition:comp,frame:Math.round(+t*60),output:`${a}/${id}.png`});}
process.exit(0);
