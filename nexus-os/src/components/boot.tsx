"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
/** Arranque: los puntos dispersos forman la palabra NEXUS y se abren. Una vez por sesión y se puede saltar. */
export function Boot({ still }: { still: boolean }) {
  const [gone, setGone] = useState(false), box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let seen = true; try { seen = !!sessionStorage.getItem("nexus-boot"); sessionStorage.setItem("nexus-boot", "1"); } catch { /* sin almacenamiento */ }
    if (seen || still || matchMedia("(prefers-reduced-motion: reduce)").matches) { setGone(true); return; }
    const c = cv.current!, x = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio), W = innerWidth, H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.scale(dpr, dpr);
    const step = Math.max(5, Math.min(9, W / 150)), tw = Math.min(W * 0.8, 760), off = document.createElement("canvas"), cols = Math.floor(tw / step), rows = Math.floor(cols * 0.26); off.width = cols; off.height = rows;
    const o = off.getContext("2d", { willReadFrequently: true })!; o.fillStyle = "#fff"; o.textAlign = "center"; o.textBaseline = "middle"; o.font = `700 ${rows * 0.98}px "Space Grotesk Variable", sans-serif`; o.fillText("NEXUS", cols / 2, rows / 2 + 1, cols);
    const d = o.getImageData(0, 0, cols, rows).data, ps: { x: number; y: number; sx: number; sy: number; d: number }[] = []; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) if (d[(r * cols + k) * 4 + 3]! > 120) { const a = Math.random() * 6.283, R = Math.max(W, H) * (0.35 + Math.random() * 0.4); ps.push({ x: W / 2 + (k - cols / 2) * step, y: H / 2 + (r - rows / 2) * step, sx: W / 2 + Math.cos(a) * R, sy: H / 2 + Math.sin(a) * R, d: k / cols }); }
    const st = { in: 0, out: 0 }, draw = () => { x.clearRect(0, 0, W, H); for (const p of ps) { const t = Math.max(0, Math.min(1, st.in * 1.45 - p.d * 0.45)), e = 1 - (1 - t) ** 4, ex = 1 + st.out * 1.5, px = (p.sx + (p.x - p.sx) * e - W / 2) * ex + W / 2, py = (p.sy + (p.y - p.sy) * e - H / 2) * ex + H / 2; x.globalAlpha = (0.12 + e * 0.88) * (1 - st.out); x.fillStyle = e > 0.985 ? "#F5F7FA" : "#8E6BFF"; x.beginPath(); x.arc(px, py, step * 0.34, 0, 6.3); x.fill(); } };
    const tl = gsap.timeline({ onUpdate: draw, onComplete: () => setGone(true) }); tl.to(st, { in: 1, duration: 1.05, ease: "power1.inOut" }).to(st, { out: 1, duration: 0.5, ease: "power2.in" }, 1.25).to(box.current, { opacity: 0, duration: 0.38, ease: "power1.in" }, 1.38);
    const skip = () => tl.timeScale(5); addEventListener("keydown", skip, { once: true }); addEventListener("pointerdown", skip, { once: true }); return () => { tl.kill(); removeEventListener("keydown", skip); removeEventListener("pointerdown", skip); };
  }, [still]);
  return gone ? null : <div ref={box} className="fixed inset-0 z-[100] bg-obs" aria-hidden><canvas ref={cv} className="size-full" /></div>;
}
