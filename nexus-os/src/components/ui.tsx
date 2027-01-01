"use client";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type HTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { I, type IconName } from "./icons";
import type { Option, Tone } from "@/lib/entities";

export const Pane = ({ className, children, ...p }: HTMLAttributes<HTMLElement>) => <section className={clsx("pane", className)} {...p}>{children}</section>;
export function Btn({ main, bad, sm, icon, busy, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { main?: boolean; bad?: boolean; sm?: boolean; icon?: IconName; busy?: boolean }) {
  return <button type="button" {...p} disabled={p.disabled || busy} className={clsx("btn", main && "btn-main", bad && "btn-bad", sm && "btn-sm", className)}>{busy ? <Spin /> : icon && <I n={icon} size={sm ? 15 : 17} />}{children}</button>;
}
export const Ico = ({ n, label, className, size = 18, ...p }: { n: IconName; label: string; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" aria-label={label} title={label} {...p} className={clsx("ico", className)}><I n={n} size={size} /></button>;
export const Spin = () => <span className="inline-block size-4 animate-spin rounded-full border-2 border-white/25 border-t-white" role="status" aria-label="Cargando" />;
const TONE: Record<Tone, string> = { neutral: "#9298A8", violet: "#A78BFA", cyan: "#22D3EE", good: "#34D399", warn: "#FBBF24", bad: "#FB7185" };
export const toneColor = (t?: Tone) => TONE[t ?? "neutral"];
export const Chip = ({ tone, children, className }: { tone?: Tone; children: ReactNode; className?: string }) => <span className={clsx("chip", className)}>{tone && <i className="dot" style={{ background: TONE[tone] }} />}{children}</span>;
export const OptChip = ({ o }: { o?: Option }) => (o ? <Chip tone={o.tone}>{o.l}</Chip> : <span className="text-tita">—</span>);
export const Skel = ({ className = "h-24" }: { className?: string }) => <div className={clsx("skel", className)} aria-hidden />;
export const Loading = ({ rows = 4 }: { rows?: number }) => <div className="grid grid-cols-1 gap-3" role="status" aria-label="Cargando">{Array.from({ length: rows }, (_, i) => <Skel key={i} className="h-14" />)}</div>;
export const Empty = ({ icon = "sparkle", children, action }: { icon?: IconName; children: ReactNode; action?: ReactNode }) => <div className="flex flex-col items-center gap-3 px-6 py-9 text-center"><span className="grid size-11 place-items-center rounded-2xl border border-white/10 bg-white/5"><I n={icon} size={20} /></span><p className="max-w-[38ch] text-[13.5px] text-[#B4BACB]">{children}</p>{action}</div>;
export const Problem = ({ error, retry }: { error: { message: string }; retry?: () => void }) => <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-bad/30 bg-bad/10 px-4 py-3 text-[13.5px]"><I n="warn" className="text-bad" /><span className="flex-1">{error.message}</span>{retry && <Btn sm onClick={retry}>Reintentar</Btn>}</div>;
export const PageHead = ({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) => <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4"><div><h1 className="text-[28px] leading-tight font-semibold md:text-[32px]">{title}</h1>{sub && <p className="mt-1 max-w-[62ch] text-[#A9AFC0]">{sub}</p>}</div>{children && <div className="flex flex-wrap items-center gap-2">{children}</div>}</header>;
export const Bar = ({ value, color, label }: { value: number; color?: string; label: string }) => <div className="bar" role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>;
export function Ring({ value, size = 76, stroke = 7, children, color = "var(--accent)" }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return <div className="relative grid place-items-center" style={{ width: size, height: size }}><svg width={size} height={size} className="-rotate-90" aria-hidden><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / .09)" strokeWidth={stroke} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, value)) / 100)} style={{ transition: "stroke-dashoffset .8s var(--ease-out)" }} /></svg><div className="absolute inset-0 grid place-items-center">{children}</div></div>;
}
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { v: T; l: string; n?: number }[]; label: string }) {
  const id = useId(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const b = ref.current, t = b?.querySelector<HTMLElement>("[aria-selected=true]"); if (b && t) b.scrollLeft = t.offsetLeft - (b.clientWidth - t.offsetWidth) / 2; }, [value]);
  const key = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const i = (items.findIndex((x) => x.v === value) + d + items.length) % items.length; onChange(items[i]!.v); requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[aria-selected=true]")?.focus()); };
  return <div ref={ref} role="tablist" aria-label={label} onKeyDown={key} className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">{items.map((t) => <button key={t.v} role="tab" aria-selected={t.v === value} tabIndex={t.v === value ? 0 : -1} onClick={() => onChange(t.v)} className={clsx("relative h-9 shrink-0 rounded-xl px-3.5 font-medium transition-colors", t.v === value ? "text-white" : "text-[#A9AFC0] hover:text-white")}>{t.v === value && <motion.span layoutId={`tab${id}`} className="absolute inset-0 rounded-xl border border-white/12 bg-white/10" transition={{ type: "spring", bounce: 0.15, duration: 0.45 }} />}<span className="relative">{t.l}{!!t.n && <span className="num ml-1.5 text-[12px] text-[#A9AFC0]">{t.n}</span>}</span></button>)}</div>;
}
export const Switch = ({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={clsx("relative h-6 w-11 shrink-0 rounded-full border transition-colors", on ? "border-white/25 bg-vio" : "border-white/15 bg-white/10")}><span className={clsx("absolute top-[3px] left-[3px] size-4 rounded-full bg-white transition-transform duration-200", on && "translate-x-5")} /></button>;
export const Setting = ({ title, detail, children }: { title: string; detail?: ReactNode; children: ReactNode }) => <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t py-4 first:border-t-0"><div className="min-w-0 flex-1 basis-60"><p className="font-medium">{title}</p>{detail && <p className="text-[13px] text-[#A9AFC0]">{detail}</p>}</div><div className="flex max-w-full items-center gap-2">{children}</div></div>;
export const Lab = ({ l, hint, error, wide, children }: { l: string; hint?: string; error?: string; wide?: boolean; children: ReactNode }) => <label className={clsx("block min-w-0 cursor-default", wide && "sm:col-span-2")}><span className="mb-1.5 block text-[13px] font-medium text-[#C5CAD8]">{l}</span>{children}{(error || hint) && <span className={clsx("mt-1 block text-[12px]", error ? "text-bad" : "text-[#8E95A7]")}>{error ?? hint}</span>}</label>;

// ── Diálogos ──
export function Modal({ open, onClose, title, children, foot, wide, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; foot?: ReactNode; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), id = useId(), last = useRef(onClose), [host, setHost] = useState<Element | null>(null);
  useEffect(() => { last.current = onClose; }); useEffect(() => setHost(document.body), []);
  useEffect(() => {
    if (!open) return; const prev = document.activeElement as HTMLElement | null; document.body.style.overflow = "hidden";
    const f = () => [...(ref.current?.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex='0']") ?? [])].filter((e) => e.offsetParent !== null);
    const t = setTimeout(() => { if (!ref.current?.contains(document.activeElement)) (ref.current?.querySelector<HTMLElement>("[data-autofocus],input,select,textarea") ?? f()[0])?.focus(); }, 40);
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); last.current(); } if (e.key === "Tab") { const xs = f(); if (!xs.length) return; const a = xs[0]!, z = xs.at(-1)!; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } };
    document.addEventListener("keydown", k, true); return () => { clearTimeout(t); document.removeEventListener("keydown", k, true); document.body.style.overflow = ""; prev?.focus?.(); };
  }, [open]);
  if (!host) return null;
  return createPortal(<AnimatePresence>{open && <div className={clsx("fixed inset-0 z-50 flex", side ? "justify-end" : "items-end justify-center md:items-center md:p-6")}>
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-[#05060A]/70 backdrop-blur-[3px]" onClick={onClose} />
    <motion.div ref={ref} role="dialog" aria-modal aria-labelledby={id} initial={side ? { x: 60, opacity: 0 } : { y: 40, opacity: 0, scale: 0.985 }} animate={{ x: 0, y: 0, opacity: 1, scale: 1 }} exit={side ? { x: 60, opacity: 0 } : { y: 30, opacity: 0 }} transition={{ type: "spring", bounce: 0.12, duration: 0.42 }}
      className={clsx("pane pane-solid relative flex w-full flex-col", side ? "h-dvh max-w-[520px] rounded-none md:m-3 md:h-[calc(100dvh-24px)] md:rounded-[22px]" : clsx("max-h-[92dvh] rounded-b-none md:max-h-[86dvh] md:rounded-b-[22px]", wide ? "md:max-w-[880px]" : "md:max-w-[620px]"))}>
      <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 md:px-6 md:pt-5"><h2 id={id} className="text-[19px] font-semibold">{title}</h2><Ico n="x" label="Cerrar" onClick={onClose} className="-mr-2" /></div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 md:px-6">{children}</div>{foot && <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] md:px-6">{foot}</div>}
    </motion.div></div>}</AnimatePresence>, host);
}
export function Menu({ label, items, icon = "dots" }: { label: string; icon?: IconName; items: { l: string; icon: IconName; run: () => void; bad?: boolean }[] }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null), ref = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!at) return; const off = (e: Event) => { if (e.type === "keydown" && (e as KeyboardEvent).key !== "Escape") return; if (e.type === "pointerdown" && list.current?.contains(e.target as Node)) return; setAt(null); if (e.type === "keydown") ref.current?.focus(); }; document.addEventListener("pointerdown", off); document.addEventListener("keydown", off); window.addEventListener("scroll", off, true); list.current?.querySelector("button")?.focus(); return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", off); window.removeEventListener("scroll", off, true); }; }, [at]);
  const move = (e: React.KeyboardEvent) => { const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const xs = [...list.current!.querySelectorAll("button")]; xs[(xs.indexOf(document.activeElement as HTMLButtonElement) + d + xs.length) % xs.length]?.focus(); };
  return <><button ref={ref} type="button" className="ico" aria-haspopup="menu" aria-expanded={!!at} aria-label={label} onClick={(e) => { e.stopPropagation(); const r = ref.current!.getBoundingClientRect(); setAt(at ? null : { x: Math.max(8, Math.min(innerWidth - 228, r.right - 220)), y: r.bottom + 6 + items.length * 42 + 12 > innerHeight ? r.top - items.length * 42 - 18 : r.bottom + 6 }); }}><I n={icon} /></button>
    {at && createPortal(<div ref={list} role="menu" onKeyDown={move} className="pane pane-solid animate-pop fixed z-[60] w-[220px] rounded-2xl p-1.5" style={{ left: at.x, top: at.y }}>{items.map((m) => <button key={m.l} role="menuitem" type="button" className={clsx("flex h-10 w-full items-center gap-3 rounded-[11px] px-3 text-left hover:bg-white/8 focus:bg-white/8 focus:outline-none", m.bad && "text-[#FDA4AF]")} onClick={(e) => { e.stopPropagation(); setAt(null); m.run(); }}><I n={m.icon} size={16} />{m.l}</button>)}</div>, document.body)}</>;
}

// ── Avisos y confirmaciones ──
type Toast = { id: number; text: string; bad?: boolean; undo?: () => void };
type Ask = { title: string; detail?: string; yes?: string; bad?: boolean; done: (v: boolean) => void };
const Ctx = createContext<{ toast: (t: string, o?: { bad?: boolean; undo?: () => void }) => void; ask: (a: Omit<Ask, "done">) => Promise<boolean>; run: <T>(f: () => Promise<T>, ok?: string) => Promise<T | undefined> }>(null!);
export const useUI = () => useContext(Ctx);
let seq = 0;
export function UIProvider({ children }: { children: ReactNode }) {
  const [ts, setTs] = useState<Toast[]>([]), [q, setQ] = useState<Ask | null>(null);
  const [v] = useState(() => {
    const drop = (id: number) => setTs((x) => x.filter((t) => t.id !== id));
    const toast = (text: string, o: { bad?: boolean; undo?: () => void } = {}) => { const id = ++seq; setTs((x) => [...x.slice(-2), { id, text, ...o }]); setTimeout(() => drop(id), o.undo || o.bad ? 7000 : 3800); };
    return { toast, drop, ask: (a: Omit<Ask, "done">) => new Promise<boolean>((done) => setQ({ ...a, done })), run: async <T,>(f: () => Promise<T>, ok?: string) => { try { const r = await f(); if (ok) toast(ok); return r; } catch (e) { toast((e as Error).message, { bad: true }); return undefined; } } };
  });
  const end = (x: boolean) => { q?.done(x); setQ(null); };
  return <Ctx.Provider value={v}>{children}
    <Modal open={!!q} onClose={() => end(false)} title={q?.title ?? ""} foot={<><Btn onClick={() => end(false)}>Cancelar</Btn><Btn main={!q?.bad} bad={q?.bad} data-autofocus onClick={() => end(true)}>{q?.yes ?? "Confirmar"}</Btn></>}><p className="text-[#C5CAD8]">{q?.detail}</p></Modal>
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[70] flex flex-col items-center gap-2 px-4 md:bottom-6"><AnimatePresence>{ts.map((t) => <motion.div key={t.id} layout initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="pane pane-solid pointer-events-auto flex max-w-[520px] items-center gap-3 rounded-2xl py-2.5 pr-2 pl-4"><I n={t.bad ? "warn" : "checkCircle"} className={t.bad ? "text-bad" : "text-good"} /><span className="text-[13.5px]">{t.text}</span>{t.undo && <Btn sm onClick={() => { t.undo!(); v.drop(t.id); }}>Deshacer</Btn>}<Ico n="x" size={14} label="Cerrar aviso" onClick={() => v.drop(t.id)} /></motion.div>)}</AnimatePresence></div>
  </Ctx.Provider>;
}

// ── Matriz de puntos 5×7 ──
const F: Record<string, number[]> = { "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14], "2": [14, 17, 1, 2, 4, 8, 31], "3": [31, 2, 4, 2, 1, 17, 14], "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14], "6": [6, 8, 16, 30, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8], "8": [14, 17, 17, 14, 17, 17, 14], "9": [14, 17, 17, 15, 1, 2, 12], "%": [24, 25, 2, 4, 8, 19, 3], Q: [14, 17, 17, 17, 21, 18, 13], K: [17, 18, 20, 24, 20, 18, 17], M: [17, 27, 21, 21, 17, 17, 17], "-": [0, 0, 0, 31, 0, 0, 0], "+": [0, 4, 4, 31, 4, 4, 0] };
const NARROW: Record<string, number[]> = { ":": [0, 1, 1, 0, 1, 1, 0], ".": [0, 0, 0, 0, 0, 1, 1], ",": [0, 0, 0, 0, 1, 1, 2], " ": [0, 0, 0, 0, 0, 0, 0] };
export function Dots({ text, size = 5, gap = 1.6, ghost = true, className, label }: { text: string; size?: number; gap?: number; ghost?: boolean; className?: string; label?: string }) {
  const s = size + gap, out: ReactNode[] = []; let x = 0;
  [...text].forEach((c, ci) => { const g = F[c] ?? NARROW[c] ?? NARROW[" "]!, w = F[c] ? 5 : 2; for (let r = 0; r < 7; r++) for (let k = 0; k < w; k++) { const on = (g[r]! >> (w - 1 - k)) & 1; if (on || (ghost && F[c])) out.push(<circle key={`${ci}-${r}-${k}`} cx={x + k * s + size / 2} cy={r * s + size / 2} r={size / 2} fill={on ? "currentColor" : "rgb(255 255 255 / .07)"} style={{ transition: "fill .3s" }} />); } x += (w + 1) * s; });
  const W = x - s - gap, H = 7 * s - gap;
  return <svg role="img" aria-label={label ?? text} viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={className}>{out}</svg>;
}
