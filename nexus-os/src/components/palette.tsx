"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { useApi, type Row } from "./api";
import { useAssistant, useDictation } from "./assistant";
import { I, type IconName } from "./icons";
import { NAV, QUICK } from "./nav";
import { Ico } from "./ui";
import { useShell } from "./shell";
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
type Item = { id: string; group: string; l: string; sub?: string; icon: IconName; run: () => void };
export function Palette() {
  const s = useShell(), a = useAssistant(), router = useRouter(), path = usePathname(), [q, setQ] = useState(""), [dq, setDq] = useState(""), [i, setI] = useState(0), list = useRef<HTMLDivElement>(null), prev = useRef<HTMLElement | null>(null), open = s.palette, d = useDictation((t) => setQ(t));
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 160); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (open) { prev.current = document.activeElement as HTMLElement; setQ(""); setI(0); } else prev.current?.focus?.(); }, [open]);
  const { data } = useApi<Row[]>(open && dq.length > 1 ? `/api/search?q=${encodeURIComponent(dq)}` : null);
  const items = useMemo<Item[]>(() => {
    const go = (h: string) => () => router.push(h), set = s.settings, f = fold(q.trim()), ok = (...x: string[]) => !f || f.split(/\s+/).every((w) => fold(x.join(" ")).includes(w));
    const nav = NAV.filter((n) => ok(n.l, n.words ?? "", "ir a")).map((n): Item => ({ id: n.href, group: "Ir a", l: n.l, icon: n.icon, run: go(n.href) })), quick = QUICK.filter((x) => ok(x.l, "crear")).map((x): Item => ({ id: x.l, group: "Crear", l: x.l, icon: x.icon, run: () => s.create(x.k, x.preset) }));
    const cmds: Item[] = ([["Modo concentración", "eye", () => s.setFocus(!s.focus)], [set.performance ? "Desactivar modo rendimiento" : "Activar modo rendimiento", "bolt", () => void s.save({ performance: !set.performance })], [set.motion === "reducido" ? "Usar animaciones completas" : "Reducir animaciones", "sparkle", () => void s.save({ motion: set.motion === "reducido" ? "completo" : "reducido" })], ["Conversación nueva con NEXUS", "chat", () => { a.fresh(); if (path !== "/nexus") s.setAssistant(true); }], ["Conectar un servicio", "plug", go("/integraciones")], ["Agregar un modelo de IA", "brain", go("/ajustes?t=ia")]] as [string, IconName, () => void][]).filter(([l]) => ok(l)).map(([l, icon, run]) => ({ id: l, group: "Comandos", l, icon, run }));
    const hits = f ? (data ?? []).map((r): Item => ({ id: `r${r.id}`, group: "En tus datos", l: r.title, sub: r.kind, icon: "file", run: go(r.href) })) : [];
    const ask: Item[] = f ? [{ id: "ask", group: "NEXUS", l: q.trim(), sub: "Pedírselo a NEXUS", icon: "orb", run: () => { if (path !== "/nexus") s.setAssistant(true); a.send(q); } }] : [];
    const sentence = f.split(/\s+/).length > 2; return sentence ? [...ask, ...hits, ...quick, ...nav, ...cmds] : f ? [...nav, ...quick, ...cmds, ...hits, ...ask] : [...quick.slice(0, 4), ...nav, ...cmds];
  }, [q, data, s, a, router, path]);
  useEffect(() => setI(0), [q]); useEffect(() => { list.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }); }, [i]);
  const pick = (x?: Item) => { if (!x) return; s.setPalette(false); x.run(); };
  if (typeof document === "undefined") return null;
  return createPortal(<AnimatePresence>{open && <div className="fixed inset-0 z-[55] flex justify-center px-3 pt-[max(12px,12dvh)]"><motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => s.setPalette(false)} className="absolute inset-0 bg-[#05060A]/65 backdrop-blur-[3px]" />
    <motion.div role="dialog" aria-modal aria-label="Buscador universal" initial={{ opacity: 0, y: -14, scale: 0.975 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ type: "spring", bounce: 0.12, duration: 0.34 }} className="pane pane-solid relative flex h-fit max-h-[min(560px,76dvh)] w-full max-w-[640px] flex-col overflow-hidden">
      <div className="flex items-center gap-3 border-b px-4"><I n="search" size={19} /><input autoFocus role="combobox" aria-expanded aria-controls="paleta" aria-activedescendant={`p${i}`} aria-label="Buscar o dar una orden" value={d.on ? d.interim : q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar, crear o pedir algo" className="h-15 flex-1 bg-transparent text-[17px] outline-none placeholder:text-[#7d8496]" onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => (x + 1) % Math.max(1, items.length)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => (x - 1 + items.length) % Math.max(1, items.length)); } else if (e.key === "Enter") { e.preventDefault(); pick(items[i]); } else if (e.key === "Escape") { e.preventDefault(); s.setPalette(false); } else if (e.key === "Tab") e.preventDefault(); }} />{d.can && <Ico n="mic" label="Dictar" onClick={() => void d.toggle()} className={clsx(d.on && "bg-cyan/20! text-cyan")} />}<kbd className="kbd max-sm:hidden">Esc</kbd></div>
      <div ref={list} id="paleta" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2">{items.map((x, n) => <div key={x.id}>{x.group !== items[n - 1]?.group && <p className="px-3 pt-2.5 pb-1 text-[12px] text-[#8E95A7]">{x.group}</p>}<button id={`p${n}`} role="option" type="button" tabIndex={-1} aria-selected={n === i} onPointerMove={() => setI(n)} onClick={() => pick(x)} className={clsx("flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left", n === i && "bg-white/10")}><I n={x.icon} size={17} /><span className="min-w-0 flex-1 truncate">{x.l}</span>{x.sub && <span className="text-[12.5px] text-tita">{x.sub}</span>}{n === i && <kbd className="kbd max-sm:hidden">Enter</kbd>}</button></div>)}</div></motion.div></div>}</AnimatePresence>, document.body);
}
