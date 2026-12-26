import {renderFrames,selectComposition,openBrowser} from '@remotion/renderer';import fs from 'fs';import {execFileSync} from 'child_process';
const [,,id,f0,n,gl,conc,mode]=process.argv;const X='/opt/pw-browsers/chromium';const hash=execFileSync('bash',['-c','(find src -type f -exec md5sum {} +; ls -R public) | md5sum']).toString().slice(0,10);
const co={serveUrl:`/tmp/aos-bundle-${hash}`,browserExecutable:X,chromiumOptions:{gl:gl==='null'?null:gl},chromeMode:mode||'headless-shell',logLevel:'error',timeoutInMilliseconds:60000};
const comp=await selectComposition({...co,id});const t=Date.now();const d=fs.mkdtempSync('/tmp/bench-');let first=0;
await renderFrames({...co,composition:comp,inputProps:{},frameRange:[+f0,+f0+ +n-1],concurrency:+conc,imageFormat:'jpeg',jpegQuality:95,outputDir:d,onStart:()=>{first=Date.now()},onFrameUpdate:()=>{},muted:true});
const u=process.resourceUsage();console.log(id,f0,gl,'c'+conc,mode||'hs',((Date.now()-first)/n).toFixed(0)+' ms/cuadro');fs.rmSync(d,{recursive:true});process.exit(0);
