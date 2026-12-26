// Capturas del funcionamiento real de sitios publicados. uso: node capturar-reales.cjs <repo zarita> <repo agency-os> <salida>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const [,,Z,A,O]=process.argv;const T={html:'text/html',css:'text/css',js:'text/javascript',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',webp:'image/webp'};
const srv=(r,port)=>http.createServer((q,s)=>{let f=path.join(r,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream'});s.end(d)})}).listen(port);
(async()=>{const s=[srv(Z,8131),srv(A,8132)];const b=await chromium.launch();
const prep=async p=>{await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)});await p.waitForTimeout(500)};
for(const [n,port] of [['zarita',8131],['aos',8132]])for(const [k,vp,d] of [['m',{width:390,height:803},2.4],['d',{width:1440,height:900},1.25]]){const p=await b.newPage({viewport:vp,deviceScaleFactor:d});await p.goto(`http://localhost:${port}/`);await prep(p);await p.screenshot({path:`${O}/${n}_${k}0.jpg`,fullPage:true,type:'jpeg',quality:88});
 if(n==='zarita'){const info=await p.evaluate(()=>({b:[...document.querySelectorAll('button,a')].slice(0,14).map(e=>e.className+'|'+e.id+'|'+e.textContent.trim().slice(0,30))}));if(k==='m')console.log(JSON.stringify(info));}
 await p.close()}await b.close();s.forEach(x=>x.close())})();
