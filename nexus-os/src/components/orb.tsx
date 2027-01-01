"use client";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
export type OrbState = "reposo" | "escuchando" | "pensando" | "respondiendo";
const NOISE = `vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 perm(vec4 x){return m289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=m289(i);vec4 p=perm(perm(perm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;
const TARGET: Record<OrbState, { amp: number; speed: number; cyan: number; spin: number }> = { reposo: { amp: 0.1, speed: 0.22, cyan: 0.12, spin: 0.08 }, escuchando: { amp: 0.16, speed: 0.55, cyan: 0.75, spin: 0.14 }, pensando: { amp: 0.27, speed: 1.05, cyan: 0.3, spin: 0.75 }, respondiendo: { amp: 0.2, speed: 0.8, cyan: 0.05, spin: 0.24 } };

function Core({ state, level, count }: { state: OrbState; level?: RefObject<number>; count: number }) {
  const group = useRef<THREE.Group>(null), waves = useRef<THREE.Group>(null), cur = useRef({ ...TARGET.reposo, lvl: 0, t: 0 });
  const [geo, pm, gm, rings] = useMemo(() => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), s = new Float32Array(count), gold = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) { const y = 1 - (i / (count - 1)) * 2, r = Math.sqrt(1 - y * y), a = gold * i, shell = i % 9 === 0 ? 1.1 + ((i * 7919) % 100) / 260 : 1; p.set([Math.cos(a) * r * shell, y * shell, Math.sin(a) * r * shell], i * 3); s[i] = ((i * 104729) % 1000) / 1000; }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    const u = () => ({ uT: { value: 0 }, uAmp: { value: 0.1 }, uLvl: { value: 0 }, uCyan: { value: 0 }, uPx: { value: 1 } });
    const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u(),
      vertexShader: `${NOISE} attribute float seed;uniform float uT,uAmp,uLvl,uPx;varying float vF,vN,vS;void main(){float n=snoise(position*1.5+vec3(0.,uT*.6,uT*.3));float n2=snoise(position*4.+uT);vec3 p=position*(1.+n*uAmp+n2*uAmp*.28+uLvl*.22*(.5+.5*n2));vec4 mv=modelViewMatrix*vec4(p,1.);vec3 nn=normalize(normalMatrix*normalize(position));vF=pow(1.-abs(nn.z),1.6);vN=n;vS=seed;gl_PointSize=uPx*(1.+seed*1.7+uLvl*1.4)*(3.6/-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float uCyan,uT;varying float vF,vN,vS;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;vec3 v=vec3(.475,.314,1.),c=vec3(.133,.827,.933),w=vec3(.96,.97,.98);vec3 col=mix(v,c,clamp(uCyan*(.35+vN),0.,1.));col=mix(col,w,smoothstep(.25,.95,vF)*.62);float tw=.72+.28*sin(uT*2.4+vS*40.);gl_FragColor=vec4(col,(1.-smoothstep(.12,.5,d))*(.26+vF*.85)*tw);}` });
    const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, uniforms: u(), vertexShader: `varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float uCyan,uLvl;varying vec3 vN;void main(){float i=pow(max(0.,-vN.z),3.2);vec3 col=mix(vec3(.475,.314,1.),vec3(.133,.827,.933),uCyan*.45);gl_FragColor=vec4(col,i*(.5+uLvl*.5));}` });
    const rings = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: "#9B7BFF", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    return [g, pm, gm, rings] as const;
  }, [count]);
  useEffect(() => () => { geo.dispose(); pm.dispose(); gm.dispose(); rings.forEach((r) => r.dispose()); }, [geo, pm, gm, rings]);
  useFrame(({ pointer, gl }, dt) => {
    const d = Math.min(dt, 0.05), c = cur.current, t = TARGET[state], k = 1 - Math.exp(-d * 3.2), idle = state === "respondiendo" ? 0.28 + 0.24 * Math.sin(c.t * 7) * Math.sin(c.t * 2.3) : 0;
    c.amp += (t.amp - c.amp) * k; c.speed += (t.speed - c.speed) * k; c.cyan += (t.cyan - c.cyan) * k; c.spin += (t.spin - c.spin) * k; c.lvl += (Math.max(level?.current ?? 0, idle) - c.lvl) * (1 - Math.exp(-d * 11)); c.t += d * c.speed * 1.6;
    for (const m of [pm, gm]) { m.uniforms.uT!.value = c.t; m.uniforms.uAmp!.value = c.amp; m.uniforms.uLvl!.value = c.lvl; m.uniforms.uCyan!.value = c.cyan; } pm.uniforms.uPx!.value = gl.getPixelRatio() * Math.max(0.7, gl.domElement.clientHeight / 420);
    if (group.current) { group.current.rotation.y += d * c.spin; group.current.rotation.x += (pointer.y * -0.22 - group.current.rotation.x) * k * 0.6; group.current.position.x += (pointer.x * 0.05 - group.current.position.x) * k * 0.6; }
    const active = state !== "reposo"; waves.current?.children.forEach((m, i) => { const ph = (c.t * 0.32 + i / 3) % 1; m.scale.setScalar(1.02 + ph * 0.3); rings[i]!.opacity = (1 - ph) * (active ? 0.34 + c.lvl * 0.4 : 0.1) * Math.min(1, ph * 6); });
  });
  return <><group ref={group}><points geometry={geo} material={pm} /></group><mesh scale={1.34} material={gm}><sphereGeometry args={[1, 48, 48]} /></mesh><group ref={waves} rotation={[1.18, 0.16, 0]}>{rings.map((m, i) => <mesh key={i} material={m}><ringGeometry args={[1.14, 1.15, 128]} /></mesh>)}</group></>;
}
const hasGL = () => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } };
export const FlatOrb = ({ className = "" }: { className?: string }) => <div aria-hidden className={`aspect-square rounded-full ${className}`} style={{ background: "radial-gradient(circle at 34% 28%, #fff 0 2%, #B9A4FF 9%, #7950FF 34%, #4615A8 62%, #150A38 100%)", boxShadow: "0 0 60px -12px #7950FF, inset 0 0 30px rgb(34 211 238 / .25)" }} />;
/** Esfera de NEXUS. Se pausa fuera de pantalla y cae a una versión plana sin WebGL o en modo rendimiento. */
export default function Orb({ state, level, flat, count = 5200, className }: { state: OrbState; level?: RefObject<number>; flat?: boolean; count?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), [ok, setOk] = useState<boolean | null>(null), [vis, setVis] = useState(true);
  useEffect(() => { setOk(hasGL()); const io = new IntersectionObserver(([e]) => setVis(!!e?.isIntersecting)); if (ref.current) io.observe(ref.current); return () => io.disconnect(); }, []);
  const label = { reposo: "NEXUS en reposo", escuchando: "NEXUS escuchando", pensando: "NEXUS pensando", respondiendo: "NEXUS respondiendo" }[state];
  return <div ref={ref} role="img" aria-label={label} className={className}>{ok === false || flat ? <div className="grid size-full place-items-center"><FlatOrb className="w-[62%]" /></div> : ok && <Canvas dpr={[1, 1.75]} frameloop={vis ? "always" : "never"} camera={{ position: [0, 0, 3.9], fov: 42 }} gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}><Core state={state} level={level} count={count} /></Canvas>}</div>;
}
