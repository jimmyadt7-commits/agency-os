import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import contact from '../../../../contact-config.json';
export const CT = contact;
export const C = {bg:'#08090D', gr:'#151821', vi:'#7950FF', wh:'#F5F7FA', ti:'#9298A8', bl:'#2563EB', cy:'#22D3EE', vl:'#A78BFF', dk:'#0D0E15', gn:'#25D366'};
export const F = {d:'Space Grotesk', b:'Inter', m:'JetBrains Mono'};
if (typeof window !== 'undefined') {
  const h = delayRender('fonts');
  Promise.all([['Space Grotesk','space-grotesk','300 700'],['Inter','inter','100 900'],['JetBrains Mono','jetbrains-mono','100 800'],['Caveat','caveat','700']].map(([n,f,w]) =>
    new FontFace(n, `url(${staticFile(`fonts/${f}.woff2`)}) format('woff2')`, {weight:w}).load().then(x => (document as any).fonts.add(x)))).then(() => continueRender(h));
}
// ---- time ----
const Off = createContext(0);
export const useT = () => useCurrentFrame() / useVideoConfig().fps;
export const cl = (x:number,a=0,b=1) => Math.min(b, Math.max(a, x));
export const mix = (a:number,b:number,p:number) => a + (b-a)*p;
export const E = {
  out:(x:number)=>1-Math.pow(1-x,4), out3:(x:number)=>1-Math.pow(1-x,3), in:(x:number)=>x*x*x, io:(x:number)=>x<.5?8*x*x*x*x:1-Math.pow(-2*x+2,4)/2, ex:(x:number)=>x>=1?1:1-Math.pow(2,-10*x),
  sio:(x:number)=>(1-Math.cos(Math.PI*x))/2, lin:(x:number)=>x, back:(x:number)=>1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2),
};
/** progress 0..1 between a and b seconds */
export const pr = (t:number,a:number,b:number,e:(x:number)=>number=E.out) => e(cl((t-a)/(b-a)));
/** eased value */
export const tw = (t:number,a:number,b:number,v0:number,v1:number,e:(x:number)=>number=E.out) => v0+(v1-v0)*pr(t,a,b,e);
/** keyframes [[t,v],...] */
export const kf = (t:number,k:[number,number][],e:(x:number)=>number=E.io) => { if(t<=k[0][0])return k[0][1]; for(let i=1;i<k.length;i++) if(t<k[i][0]) return tw(t,k[i-1][0],k[i][0],k[i-1][1],k[i][1],e); return k[k.length-1][1]; };
/** closed-form damped spring 0->1 */
export const spr = (t:number,t0=0,f=2.4,z=.62) => { const x=t-t0; if(x<=0)return 0; const w=2*Math.PI*f, wd=w*Math.sqrt(1-z*z); return 1-Math.exp(-z*w*x)*(Math.cos(wd*x)+(z*w/wd)*Math.sin(wd*x)); };
export const rnd = (n:number) => { let x=Math.imul((n|0)+0x6D2B79F5,0x9E3779B1); x=Math.imul(x^(x>>>15),x|1); x^=x+Math.imul(x^(x>>>7),x|61); return ((x^(x>>>14))>>>0)/4294967296; };
export const wob = (t:number,s=0,f=.35) => Math.sin(t*f*6.283+s*12.9)*.6+Math.sin(t*f*3.7+s*7.1)*.4;
export const S: React.FC<{a:number;b:number;children:React.ReactNode;z?:number}> = ({a,b,children,z}) => { const {fps}=useVideoConfig(); return <Sequence from={Math.round(a*fps)} durationInFrames={Math.max(1,Math.round(b*fps)-Math.round(a*fps))} style={{zIndex:z,isolation:"isolate"}}>{children}</Sequence>; };
export const Box: React.FC<React.HTMLAttributes<HTMLDivElement>&{x?:number;y?:number;w?:number|string;h?:number|string;c?:boolean}> = ({x=0,y=0,w,h,c,style,...r}) => <div {...r} style={{position:'absolute',left:x,top:y,width:w,height:h,...(c?{transform:'translate(-50%,-50%)'}:{}),...style}}/>;
export const Pic: React.FC<{src:string;style?:React.CSSProperties;fit?:'cover'|'contain'}> = ({src,style,fit='cover'}) => <Img src={staticFile(src)} style={{width:'100%',height:'100%',objectFit:fit,display:'block',...style}}/>;
// ---- type ----
type KM='rise'|'blur'|'slam'|'fade'|'flip'|'side'|'drop'|'wide';
/** kinetic text: *accent* words, \n line breaks. unit word|char */
export const K: React.FC<{t0?:number;out?:number;text:string;size:number;m?:KM;unit?:'w'|'c';st?:number;d?:number;w?:number;lh?:number;ls?:number;color?:string;acc?:string;font?:string;align?:'left'|'center'|'right';style?:React.CSSProperties;up?:boolean}> =
({t0=0,out,text,size,m='rise',unit='w',st=.07,d=.6,w=700,lh=1.02,ls=-.035,color=C.wh,acc,font=F.d,align='center',style,up}) => {
  const t=useT(); let n=0, open=false; const o=out!==undefined?pr(t,out,out+.32,E.in):0;
  return <div style={{fontFamily:font,fontSize:size,fontWeight:w,lineHeight:lh,letterSpacing:`${ls}em`,color,textAlign:align,textTransform:up?'uppercase':undefined,...style}}>
    {text.split('\n').map((l,i)=><div key={i} style={{whiteSpace:'nowrap'}}>{l.split(' ').map((wd,j)=>{
      const stars=wd.split('*').length-1; const a=open||stars>0; if(stars%2)open=!open; const tx=wd.replace(/\*/g,'');
      const units=unit==='c'?[...tx]:[tx];
      return <span key={j} style={{display:'inline-block',whiteSpace:'nowrap',marginRight:'.25em'}}>{units.map((u,q)=>{ const k=n++; const s=t0+k*st; const p=pr(t,s,s+d,m==='slam'?E.ex:E.out); const os=o;
        let tr='',f='',op=1; const mask=m==='rise'||m==='drop';
        if(m==='rise')tr=`translateY(${(1-p)*112-os*112}%) rotate(${(1-p)*7}deg)`; if(m==='drop')tr=`translateY(${-(1-p)*112+os*112}%)`;
        if(m==='blur'){tr=`translateY(${(1-p)*.35-os*.3}em) scale(${1+(1-p)*.12})`;f=(p<1||os>0)?`blur(${((1-p)*18+os*14).toFixed(2)}px)`:'';op=p*(1-os);}
        if(m==='slam'){tr=`scale(${mix(2.6,1,p)-os*.3})`;f=p<.98?`blur(${((1-p)*22).toFixed(2)}px)`:'';op=cl(p*2.2)*(1-os);}
        if(m==='fade'){op=p*(1-os);}
        if(m==='flip'){tr=`perspective(900px) rotateX(${(1-p)*-95+os*90}deg)`;op=cl(p*3)*(1-os);}
        if(m==='side'){tr=`translateX(${(1-p)*-.9+os*.8}em) skewX(${(1-p)*14}deg)`;op=p*(1-os);f=p<.97?`blur(${((1-p)*9).toFixed(1)}px)`:'';}
        if(m==='wide'){tr=`scaleX(${mix(1.8,1,p)})`;op=p*(1-os);f=p<.97?`blur(${((1-p)*10).toFixed(1)}px)`:'';}
        const ac:React.CSSProperties=a?(acc?{color:acc}:{backgroundImage:`linear-gradient(100deg,#C6B3FF 0%,#9A78FF 45%,#7F57FF 100%)`,WebkitBackgroundClip:'text',backgroundClip:'text',color:'transparent'}):{};
        const inner=<span style={{display:'inline-block',transform:tr,filter:f||undefined,opacity:op,transformOrigin:m==='flip'?'50% 100%':'50% 60%',padding:'0 .04em .1em',margin:'0 -.04em -.1em',...ac}}>{u}</span>;
        return mask?<span key={q} style={{display:'inline-block',overflow:'hidden',verticalAlign:'top',padding:'.12em .06em .13em',margin:'-.12em -.06em -.13em'}}>{inner}</span>:<React.Fragment key={q}>{inner}</React.Fragment>; })}</span>; })}</div>)}
  </div>; };
export const Type: React.FC<{t0?:number;text:string;cps?:number;size:number;style?:React.CSSProperties;caret?:boolean;color?:string}> = ({t0=0,text,cps=22,size,style,caret=true,color=C.wh}) => { const t=useT(); const n=Math.floor(cl((t-t0)*cps,0,text.length)); return <span style={{fontFamily:F.m,fontSize:size,color,whiteSpace:'pre',...style}}>{text.slice(0,n)}{caret&&<span style={{display:'inline-block',width:'.55em',height:'1.05em',verticalAlign:'-.18em',marginLeft:'.06em',background:C.vi,opacity:(n<text.length&&t>t0)||(t*2.2)%1<.55?1:0}}/>}</span>; };
export const Mono: React.FC<{children:React.ReactNode;size?:number;color?:string;style?:React.CSSProperties}> = ({children,size=26,color=C.ti,style}) => <div style={{fontFamily:F.m,fontSize:size,color,letterSpacing:'.02em',whiteSpace:'nowrap',...style}}>{children}</div>;
// ---- surfaces ----
export const glass = (r=36,a=.62):React.CSSProperties => ({borderRadius:r,background:`linear-gradient(155deg,rgba(62,52,110,${a}) 0%,rgba(24,24,38,${a+.16}) 45%,rgba(14,14,22,${a+.22}) 100%)`,boxShadow:'inset 0 1.5px 0 rgba(255,255,255,.22), inset 0 0 0 1.5px rgba(168,146,255,.17), 0 40px 90px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.35)'});
export const Glass: React.FC<{x?:number;y?:number;w?:number;h?:number;r?:number;style?:React.CSSProperties;children?:React.ReactNode;c?:boolean}> = ({x,y,w,h,r=36,style,children,c}) => <Box x={x} y={y} w={w} h={h} c={c} style={{...glass(r),...style}}>{children}</Box>;
/** label used on every conceptual demo or real project */
export const Tag: React.FC<{kind:'real'|'demo';text?:string;x?:number;y?:number;t0?:number;c?:boolean}> = ({kind,text,x=540,y=290,t0=0,c=true}) => { const t=useT(); const p=pr(t,t0,t0+.5); return <Box x={x} y={y} style={{transform:`translate(${c?-50:0}%,-50%) translateY(${(1-p)*24}px)`,opacity:p,display:'flex',alignItems:'center',gap:16,padding:'15px 30px 15px 24px',borderRadius:99,background:kind==='real'?'rgba(121,80,255,.24)':'rgba(18,19,28,.9)',boxShadow:`inset 0 0 0 2px ${kind==='real'?C.vi:'rgba(146,152,168,.5)'}`,fontFamily:F.b,fontWeight:600,fontSize:30,color:C.wh,whiteSpace:'nowrap'}}><span style={{width:14,height:14,borderRadius:9,background:kind==='real'?C.cy:C.ti}}/>{text??(kind==='real'?'Proyecto real':'Proyecto conceptual')}</Box>; };
// ---- backgrounds ----
export const Grain: React.FC = () => <AbsoluteFill style={{pointerEvents:'none',background:'radial-gradient(120% 78% at 50% 46%,transparent 52%,rgba(3,3,6,.72) 100%)'}}/>;
export const Aurora: React.FC<{seed?:number;a?:number;hue?:string;hue2?:string;y?:number}> = ({seed=1,a=1,hue='121,80,255',hue2='104,44,226',y=0}) => { const t=useT(); return <AbsoluteFill style={{background:C.bg,overflow:'hidden'}}>
  {[0,1,2].map(i=><div key={i} style={{position:'absolute',width:1500,height:1500,left:-210+wob(t,seed+i,.05)*300+(i-1)*330,top:y+120+i*380+wob(t,seed*3+i,.04)*260-300,borderRadius:'50%',background:`radial-gradient(closest-side,rgba(${i===1?hue2:hue},${(.40-i*.07)*a}),rgba(${i===1?hue2:hue},${.12*a}) 48%,transparent 72%)`,transform:`scale(${1+wob(t,i+seed,.06)*.18},${.8+.2*wob(t,i*2+seed,.05)})`}}/>)}</AbsoluteFill>; };
export const Dust: React.FC<{n?:number;seed?:number;sp?:number;a?:number;vy?:number}> = ({n=34,seed=3,sp=1,a=.6,vy=-26}) => { const t=useT(); return <AbsoluteFill>{Array.from({length:n},(_,i)=>{const z=rnd(i*7+seed); const s=2+z*z*9; const y=((rnd(i*3+seed)*2100+t*vy*sp*(0.5+z*2))%2100+2100)%2100-90; const x=rnd(i*5+seed)*1080+wob(t,i,.08)*40; return <div key={i} style={{position:'absolute',left:x,top:y,width:s,height:s,borderRadius:9,background:z>.8?C.vl:C.wh,opacity:a*(.15+z*.55)*(0.6+.4*wob(t,i*2,.3)),filter:z>.86?`blur(${(z-.8)*22}px)`:undefined}}/>;})}</AbsoluteFill>; };
export const Floor: React.FC<{sp?:number;y?:number;a?:number;color?:string}> = ({sp=90,y=1180,a=.5,color='121,80,255'}) => { const t=useT(); return <div style={{position:'absolute',left:0,right:0,top:y,bottom:0,perspective:700,perspectiveOrigin:'50% 0%',overflow:'hidden',WebkitMaskImage:'linear-gradient(transparent,#000 42%)',maskImage:'linear-gradient(transparent,#000 42%)'}}><div style={{position:'absolute',left:-2000,right:-2000,top:0,height:2600,transformOrigin:'50% 0',transform:'rotateX(74deg)',backgroundImage:`linear-gradient(rgba(${color},${a}) 2.5px,transparent 2.5px),linear-gradient(90deg,rgba(${color},${a}) 2.5px,transparent 2.5px)`,backgroundSize:'150px 150px',backgroundPosition:`5px ${(t*sp)%150}px`}}/></div>; };
export const Beams: React.FC<{a?:number;rot?:number}> = ({a=.5,rot=0}) => { const t=useT(); return <AbsoluteFill style={{overflow:'hidden'}}>{[0,1,2,3].map(i=><div key={i} style={{position:'absolute',left:540-130,top:-500,width:260+i*40,height:2900,transformOrigin:'50% 0',transform:`rotate(${rot-34+i*22+wob(t,i,.07)*8}deg)`,background:`linear-gradient(90deg,transparent,rgba(${i%2?'112,70,255':'150,104,255'},${a*(.22+.08*wob(t,i+4,.13))}),transparent)`,WebkitMaskImage:'linear-gradient(#000,transparent 78%)',maskImage:'linear-gradient(#000,transparent 78%)'}}/>)}</AbsoluteFill>; };
export const Glow: React.FC<{x:number;y:number;r:number;c?:string;a?:number}> = ({x,y,r,c='121,80,255',a=.5}) => <Box x={x-r} y={y-r} w={r*2} h={r*2} style={{background:`radial-gradient(closest-side,rgba(${c},${a}),rgba(${c},${a*.3}) 45%,transparent)`}}/>;
// ---- transitions ----
/** directional motion blur filter defs */
export const MB: React.FC<{id:string;x?:number;y?:number}> = ({id,x=0,y=0}) => <svg width={0} height={0} style={{position:'absolute'}}><filter id={id} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={`${Math.abs(x).toFixed(2)} ${Math.abs(y).toFixed(2)}`}/></filter></svg>;
/** whip pan: children slide by dir with real directional blur. mode in/out in local time */
export const Whip: React.FC<{len:number;i?:number;o?:number;dir?:'x'|'y';sg?:number;children:React.ReactNode}> = ({len,i=.4,o=.4,dir='x',sg=1,children}) => { const t=useT(); const id=React.useId().replace(/:/g,'');
  const D=dir==='x'?1080:1920; const pos=(tt:number)=>(i>0&&tt<i?(1-E.out(cl(tt/i)))*D*sg:0)+(o>0&&tt>len-o?-E.in(cl((tt-len+o)/o))*D*sg:0); const p=pos(t); const v=(pos(t+.008)-pos(t-.008))/.016; const b=cl(Math.abs(v)*.0055,0,60);
  return <AbsoluteFill style={{transform:dir==='x'?`translateX(${p}px)`:`translateY(${p}px)`,filter:b>1.2?`url(#${id})`:undefined}}>{b>1.2&&<MB id={id} x={dir==='x'?b:0} y={dir==='y'?b:0}/>}{children}</AbsoluteFill>; };
/** iris / wipe masks revealing the next scene */
export const Reveal: React.FC<{t0?:number;d?:number;kind:'iris'|'diag'|'up'|'bars'|'slit';x?:number;y?:number;children:React.ReactNode}> = ({t0=0,d=.6,kind,x=540,y=960,children}) => { const t=useT(); const p=pr(t,t0,t0+d,E.io); if(p<=0)return null; let cp='';
  if(kind==='iris')cp=`circle(${p*1650}px at ${x}px ${y}px)`; if(kind==='diag'){const q=-60+p*220;cp=`polygon(0 0,${q+40}% 0,${q}% 100%,0 100%)`;} if(kind==='up')cp=`inset(${(1-p)*100}% 0 0 0 round ${(1-p)*120}px)`; if(kind==='slit')cp=`inset(${(1-p)*50}% 0)`;
  if(kind==='bars'){const n=6;const pts:string[]=[];for(let i=0;i<n;i++){const q=E.out(cl(p*1.8-i*.13));const x0=i*100/n,x1=(i+1)*100/n+.1;pts.push(`M${x0*10.8} ${1920} L${x0*10.8} ${1920-q*1920} L${x1*10.8} ${1920-q*1920} L${x1*10.8} 1920 Z`);} cp=`path('${pts.join(' ')}')`;}
  return <AbsoluteFill style={{clipPath:p<1?cp:undefined}}>{children}</AbsoluteFill>; };
export const Shake: React.FC<{at:number[];a?:number;children:React.ReactNode}> = ({at,a=16,children}) => { const t=useT(); let x=0,y=0; for(const h of at){const u=t-h; if(u>=0&&u<.5){const e=Math.exp(-u*11)*a;x+=Math.sin(u*95)*e;y+=Math.cos(u*83)*e;}} return <AbsoluteFill style={{transform:x||y?`translate(${x}px,${y}px) scale(1.02)`:undefined}}>{children}</AbsoluteFill>; };
// ---- captions: [t0,t1,text] ----
export type Cap=[number,number,string];
export const Caps: React.FC<{caps:Cap[];y?:number}> = ({caps,y=1512}) => { const t=useT(); const c=caps.find(q=>t>=q[0]&&t<q[1]); if(!c)return null; const w=c[2].split(' '); const chunks:string[][]=[]; let cur:string[]=[]; let len=0; for(const q of w){ if(len+q.length>27&&cur.length){chunks.push(cur);cur=[];len=0;} cur.push(q);len+=q.length+1;} if(cur.length)chunks.push(cur);
  const tot=c[2].length; let acc=0; const sp=c[1]-c[0]-.12; let i=0,s0=c[0]; for(;i<chunks.length;i++){const L=chunks[i].join(' ').length+1; const e=c[0]+sp*Math.min(1,(acc+L)/(tot+1)); if(t<e||i===chunks.length-1)break; acc+=L; s0=e;} const ch=chunks[i]; const L=ch.join(' ').length+1; const cp=(t-c[0])/sp*(tot+1)-acc; let a2=0; const p=pr(t,s0,s0+.18);
  return <div style={{position:'absolute',left:0,right:0,top:y,display:'flex',justifyContent:'center'}}><div style={{padding:'14px 30px 17px',borderRadius:22,background:'rgba(8,9,13,.82)',boxShadow:'inset 0 0 0 1.5px rgba(168,146,255,.22)',fontFamily:F.b,fontWeight:650,fontSize:46,letterSpacing:'-.012em',color:C.wh,whiteSpace:'nowrap',transform:`translateY(${(1-p)*14}px)`,opacity:.3+.7*p}}>{ch.map((q,k)=>{const on=cp>=a2-1; a2+=q.length+1; return <span key={k} style={{color:on?C.wh:'rgba(245,247,250,.42)',marginRight:k<ch.length-1?'.26em':0}}>{q}</span>;})}</div></div>; };
