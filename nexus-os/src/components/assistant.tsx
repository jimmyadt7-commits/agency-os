"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Md } from "./md";
import { api, touch, useApi, type Row } from "./api";
import { Btn, Chip, Ico, Spin, useUI } from "./ui";
import { I, type IconName } from "./icons";
import { useShell } from "./shell";
import { money } from "@/lib/money";
import type { OrbState } from "./orb";
export const Orb = dynamic(() => import("./orb"), { ssr: false });

export type Step = { tool: string; label: string; status: string; text: string; link?: string; approvalId?: string };
export type Msg = { id: string; role: "user" | "assistant"; content: string; steps?: Step[]; engine?: string; cost?: number; tokens_in?: number; tokens_out?: number; attachments?: { name: string; mime: string }[]; live?: boolean };
type Attach = { id?: string; name: string; mime: string; data?: string; busy?: boolean };
type A = { messages: Msg[]; state: OrbState; busy: boolean; conv: string | null; agent: string; setAgent: (s: string) => void; send: (t: string) => void; stop: () => void; fresh: () => void; open: (id: string) => void; level: RefObject<number>; listening: boolean; listen: () => void; interim: string; canListen: boolean; speak: (t: string) => void; speaking: boolean; files: Attach[]; attach: (f: FileList | File[]) => void; drop: (i: number) => void };
const Ctx = createContext<A>(null!);
export const useAssistant = () => useContext(Ctx);
const plain = (s: string) => s.replace(/```[\s\S]*?```/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_#`>|~]/g, "").replace(/\bQ(?=[\d.,])/g, "").slice(0, 2400);
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const SR = () => { const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };

/** Dictado genérico reutilizable. Mide el volumen del micrófono sólo en escritorio para no pelear por el audio en móviles. */
export function useDictation(onFinal: (t: string) => void, level?: RefObject<number>) {
  const [on, setOn] = useState(false), [interim, setInterim] = useState(""), [can, setCan] = useState(false), rec = useRef<Rec | null>(null), off = useRef<() => void>(() => {}), fin = useRef(onFinal), ui = useUI();
  useEffect(() => { fin.current = onFinal; }); useEffect(() => { setCan(!!SR()); return () => { rec.current?.abort(); off.current(); }; }, []);
  const toggle = useCallback(async () => {
    if (rec.current) { rec.current.stop(); return; }
    const C = SR(); if (!C) { ui.toast("Este navegador no ofrece dictado. Prueba con Chrome o Edge.", { bad: true }); return; }
    const r = new C(); let text = ""; r.lang = "es-GT"; r.interimResults = true; r.continuous = false; rec.current = r;
    r.onresult = (e) => { let t = ""; for (let i = 0; i < e.results.length; i++) { t += e.results[i]![0]!.transcript; } text = t; setInterim(t); };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") ui.toast(e.error === "not-allowed" ? "Permite el micrófono en el navegador para dictar." : "No se pudo escuchar. Inténtalo otra vez.", { bad: true }); };
    r.onend = () => { rec.current = null; off.current(); setOn(false); setInterim(""); if (text.trim()) fin.current(text.trim()); };
    try { r.start(); setOn(true); } catch { rec.current = null; return; }
    if (level && !/Android|iPhone|iPad/i.test(navigator.userAgent)) try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }), ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(s).connect(an); const buf = new Uint8Array(an.frequencyBinCount); let raf = 0;
      const loop = () => { an.getByteFrequencyData(buf); level.current = Math.min(1, buf.reduce((a, b) => a + b, 0) / buf.length / 90); raf = requestAnimationFrame(loop); }; loop();
      off.current = () => { cancelAnimationFrame(raf); s.getTracks().forEach((t) => t.stop()); void ac.close(); level.current = 0; off.current = () => {}; }; if (!rec.current) off.current();
    } catch { /* sin medidor: el dictado sigue funcionando */ }
  }, [ui, level]);
  return { on, interim, can, toggle };
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { settings } = useShell(), ui = useUI(), [messages, setMessages] = useState<Msg[]>([]), [state, setState] = useState<OrbState>("reposo"), [busy, setBusy] = useState(false), [conv, setConv] = useState<string | null>(null), [agent, setAgentS] = useState("nexus"), [files, setFiles] = useState<Attach[]>([]), [speaking, setSpeaking] = useState(false);
  const level = useRef(0), ctl = useRef<AbortController | null>(null), audio = useRef<HTMLAudioElement | null>(null), convRef = useRef<string | null>(null), voiced = useRef(false);
  const hush = useCallback(() => { window.speechSynthesis?.cancel(); audio.current?.pause(); audio.current = null; setSpeaking(false); setState((s) => (s === "respondiendo" ? "reposo" : s)); }, []);
  const speak = useCallback(async (t: string) => {
    hush(); const text = plain(t); if (!text.trim()) return; const begin = () => { setSpeaking(true); setState("respondiendo"); }, end = () => { setSpeaking(false); setState((s) => (s === "respondiendo" ? "reposo" : s)); };
    if (settings.voice.engine === "elevenlabs") { try { const r = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }); if (!r.ok) throw new Error((await r.json()).error); const a = new Audio(URL.createObjectURL(await r.blob())); audio.current = a; a.onended = end; a.onplay = begin; await a.play(); return; } catch (e) { ui.toast(`${(e as Error).message}. Uso la voz del navegador.`, { bad: true }); } }
    if (!window.speechSynthesis) { ui.toast("Este navegador no tiene voz.", { bad: true }); return; }
    const u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices(); u.lang = "es-GT"; u.voice = vs.find((v) => v.voiceURI === settings.voice.voiceId) ?? vs.find((v) => /^es[-_](GT|MX|US|419)/i.test(v.lang)) ?? vs.find((v) => v.lang.startsWith("es")) ?? null; u.rate = 1.04; u.onstart = begin; u.onend = end; u.onerror = end; speechSynthesis.speak(u);
  }, [settings.voice, hush, ui]);
  const send = useCallback(async (raw: string) => {
    const text = raw.trim(); if (!text || ctl.current) return; if (files.some((f) => f.busy)) { ui.toast("Espera a que termine de subir el archivo."); return; }
    hush(); const ac = new AbortController(); ctl.current = ac; setBusy(true); setState("pensando"); const mine = files; setFiles([]);
    const id = `t${Date.now()}`, patch = (f: (m: Msg) => Msg) => setMessages((xs) => xs.map((m) => (m.id === id ? f(m) : m)));
    setMessages((xs) => [...xs, { id: `${id}u`, role: "user", content: text, attachments: mine.map((f) => ({ name: f.name, mime: f.mime })) }, { id, role: "assistant", content: "", steps: [], live: true }]);
    let full = "", failed = "";
    try {
      const r = await fetch("/api/chat", { method: "POST", signal: ac.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ text, agent, conversationId: convRef.current, documents: mine.filter((f) => f.id).map((f) => f.id), images: mine.filter((f) => f.data).map((f) => ({ name: f.name, mime: f.mime, data: f.data })) }) });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? "NEXUS no respondió");
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const parts = buf.split("\n\n"); buf = parts.pop()!;
        for (const p of parts) { if (!p.startsWith("data: ")) continue; const e = JSON.parse(p.slice(6));
          if (e.type === "conversacion") { convRef.current = e.id; setConv(e.id); touch("conversations"); } else if (e.type === "texto") { full += e.delta; setState("respondiendo"); patch((m) => ({ ...m, content: full })); } else if (e.type === "estado") setState(e.value === "respondiendo" ? "respondiendo" : "pensando");
          else if (e.type === "paso") patch((m) => ({ ...m, steps: [...(m.steps ?? []), e.step] })); else if (e.type === "error") failed = e.message; else if (e.type === "fin") patch((m) => ({ ...m, engine: e.engine, cost: e.cost, tokens_in: e.tokensIn, tokens_out: e.tokensOut })); } }
    } catch (e) { if (!ac.signal.aborted) failed = (e as Error).message; }
    patch((m) => ({ ...m, live: false, content: failed ? `${m.content}\n\n_${failed}_`.trim() : m.content || (ac.signal.aborted ? "_Detenido._" : "Listo.") })); ctl.current = null; setBusy(false); setState("reposo");
    if (full && !failed && (voiced.current || settings.voice.auto)) void speak(full); voiced.current = false;
  }, [agent, files, hush, settings.voice.auto, speak, ui]);
  const { on: listening, interim, can, toggle } = useDictation((t) => { voiced.current = true; void send(t); }, level);
  useEffect(() => { if (listening) setState("escuchando"); else setState((s) => (s === "escuchando" ? "reposo" : s)); }, [listening]);
  const open = useCallback(async (id: string) => { ctl.current?.abort(); const c = await ui.run(() => api<Row>(`/api/conversations/${id}`)); if (!c) return; convRef.current = id; setConv(id); setAgentS(c.agent ?? "nexus"); setMessages(c.messages); }, [ui]);
  const fresh = useCallback(() => { ctl.current?.abort(); hush(); convRef.current = null; setConv(null); setMessages([]); setFiles([]); }, [hush]);
  const attach = useCallback((list: FileList | File[]) => { for (const f of [...list].slice(0, 6)) {
    const tmp: Attach = { name: f.name, mime: f.type || "text/plain", busy: true }; setFiles((x) => [...x, tmp]); const swap = (n: Attach | null) => setFiles((x) => x.flatMap((y) => (y === tmp ? (n ? [n] : []) : [y])));
    if (/^image\/(png|jpeg|webp|gif)$/.test(f.type)) { if (f.size > 5e6) { ui.toast(`${f.name} supera 5 MB`, { bad: true }); swap(null); continue; } const rd = new FileReader(); rd.onload = () => swap({ name: f.name, mime: f.type, data: String(rd.result).split(",")[1] }); rd.readAsDataURL(f); }
    else { const form = new FormData(); form.append("file", f); api<Row>("/api/documents", { form }).then((d) => swap({ id: d.id, name: d.name, mime: d.mime }), (e) => { ui.toast((e as Error).message, { bad: true }); swap(null); }); } } }, [ui]);
  const value = useMemo<A>(() => ({ messages, state, busy, conv, agent, setAgent: (s) => { setAgentS(s); fresh(); }, send: (t) => void send(t), stop: () => { ctl.current?.abort(); hush(); }, fresh, open: (id) => void open(id), level, listening, listen: () => void toggle(), interim, canListen: can, speak: (t) => void speak(t), speaking, files, attach, drop: (i) => setFiles((x) => x.filter((_, j) => j !== i)) }), [messages, state, busy, conv, agent, fresh, send, hush, open, listening, toggle, interim, can, speak, speaking, files, attach]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const STEP: Record<string, { i: IconName; c: string }> = { ok: { i: "checkCircle", c: "text-good" }, error: { i: "warn", c: "text-bad" }, aprobacion: { i: "hand", c: "text-warn" }, denegado: { i: "lock", c: "text-bad" } };
export function Steps({ steps }: { steps: Step[] }) {
  return <ul className="mb-2 grid grid-cols-1 gap-1.5">{steps.map((s, i) => { const k = STEP[s.status] ?? STEP.ok!; return <li key={i}><details className="group rounded-xl border bg-white/3 text-[13px]"><summary className="flex list-none items-center gap-2 px-3 py-2"><I n={k.i} size={15} className={k.c} /><span className="min-w-0 flex-1 truncate">{s.label}</span>{s.status === "aprobacion" && <Chip tone="warn">Espera tu aprobación</Chip>}<I n="down" size={12} className="text-tita transition-transform group-open:rotate-180" /></summary><div className="border-t px-3 py-2 text-[#C5CAD8]"><p className="max-h-44 overflow-y-auto whitespace-pre-wrap">{s.text}</p>{s.link && <Link href={s.link} className="mt-1.5 inline-flex items-center gap-1 text-[#C4B5FD]">Abrir<I n="arrow" size={12} /></Link>}</div></details>{s.status === "aprobacion" && s.approvalId && <ApproveInline id={s.approvalId} />}</li>; })}</ul>;
}
function ApproveInline({ id }: { id: string }) {
  const ui = useUI(), [done, setDone] = useState(""), [busy, setBusy] = useState(false);
  const go = async (approve: boolean) => { setBusy(true); const r = await ui.run(() => api<{ text: string }>(`/api/approvals/${id}`, { body: { approve } })); setBusy(false); if (r) { setDone(r.text); touch("approvals", "notifications"); } };
  return done ? <p className="mt-1.5 px-1 text-[13px] text-[#C5CAD8]">{done}</p> : <div className="mt-2 flex gap-2"><Btn sm main busy={busy} icon="check" onClick={() => void go(true)}>Aprobar</Btn><Btn sm disabled={busy} onClick={() => void go(false)}>Rechazar</Btn></div>;
}
export function Messages({ compact }: { compact?: boolean }) {
  const a = useAssistant(), end = useRef<HTMLDivElement>(null), last = a.messages.at(-1);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [a.messages.length, last?.content, last?.steps?.length]);
  return <div className={clsx("mx-auto grid w-full gap-6", !compact && "max-w-[760px]")} role="log" aria-label="Conversación">{a.messages.map((m) => m.role === "user" ? <div key={m.id} className="ml-auto max-w-[86%] animate-in"><div className="rounded-[18px] rounded-br-md bg-vio px-4 py-2.5 whitespace-pre-wrap text-white">{m.content}</div>{!!m.attachments?.length && <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">{m.attachments.map((f) => <Chip key={f.name}><I n={f.mime.startsWith("image/") ? "image" : "file"} size={12} />{f.name}</Chip>)}</div>}</div>
    : <div key={m.id} className="max-w-full min-w-0 animate-in">{!!m.steps?.length && <Steps steps={m.steps} />}{m.content ? <div className={compact ? "text-[14px]" : "text-[15px] leading-relaxed"}><Md>{m.content}</Md></div> : m.live && <p className="flex items-center gap-2 text-tita"><Spin />Pensando</p>}
      {!m.live && m.content && <div className="mt-1.5 -ml-2 flex items-center gap-0.5 text-tita"><Ico n="copy" size={14} label="Copiar respuesta" onClick={() => void navigator.clipboard.writeText(m.content)} /><Ico n={a.speaking ? "mute" : "speaker"} size={14} label={a.speaking ? "Detener voz" : "Escuchar respuesta"} onClick={() => (a.speaking ? a.stop() : a.speak(m.content))} />{m.engine && m.engine !== "error" && <span className="ml-1 text-[12px]">{m.engine === "local" ? "Motor local, sin costo" : `${m.engine}${m.cost ? ` · ${money(m.cost, "USD")}` : ""} · ${((m.tokens_in ?? 0) + (m.tokens_out ?? 0)).toLocaleString("es-GT")} tokens`}</span>}</div>}</div>)}<div ref={end} /></div>;
}
export function Composer({ autoFocus, compact }: { autoFocus?: boolean; compact?: boolean }) {
  const a = useAssistant(), [t, setT] = useState(""), file = useRef<HTMLInputElement>(null), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const b = box.current; if (b) { b.style.height = "0"; b.style.height = `${Math.min(180, b.scrollHeight)}px`; } }, [t, a.interim]); useEffect(() => { if (autoFocus) box.current?.focus({ preventScroll: true }); }, [autoFocus]);
  const go = () => { if (a.busy || !t.trim()) return; a.send(t); setT(""); };
  return <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) a.attach(e.dataTransfer.files); }} className={clsx("pane pane-solid mx-auto w-full p-2 focus-within:border-white/20", !compact && "max-w-[760px]")}>
    {!!a.files.length && <div className="flex flex-wrap gap-1.5 px-2 pt-1.5 pb-1">{a.files.map((f, i) => <span key={i} className="chip pr-1">{f.busy ? <Spin /> : <I n={f.data ? "image" : "file"} size={12} />}<span className="max-w-40 truncate">{f.name}</span><button type="button" aria-label={`Quitar ${f.name}`} className="grid size-5 place-items-center rounded-full hover:bg-white/15" onClick={() => a.drop(i)}><I n="x" size={10} /></button></span>)}</div>}
    <textarea ref={box} rows={1} aria-label="Mensaje para NEXUS" value={a.listening ? a.interim : t} readOnly={a.listening} placeholder={a.listening ? "Te escucho…" : "Escribe o dicta una instrucción"} onChange={(e) => setT(e.target.value)} onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); a.attach(e.clipboardData.files); } }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} className="block max-h-44 w-full resize-none bg-transparent px-2.5 py-2 text-[15px] leading-relaxed outline-none placeholder:text-[#7d8496] max-md:text-[16px]" />
    <div className="flex items-center gap-1"><input ref={file} type="file" multiple hidden accept=".pdf,.docx,.txt,.md,.csv,.json,.xlsx,image/png,image/jpeg,image/webp,image/gif" onChange={(e) => { if (e.target.files) a.attach(e.target.files); e.target.value = ""; }} /><Ico n="clip" label="Adjuntar documento o imagen" onClick={() => file.current?.click()} /><div className="flex-1" />{a.canListen && <Ico n="mic" label={a.listening ? "Terminar dictado" : "Hablar con NEXUS"} aria-pressed={a.listening} onClick={a.listen} className={clsx(a.listening && "bg-cyan/20! text-cyan")} />}{a.busy ? <Ico n="stop" label="Detener" onClick={a.stop} className="bg-white/12" /> : <Ico n="arrowUp" label="Enviar" disabled={!t.trim()} onClick={go} className="bg-vio hover:bg-vio! hover:brightness-115 disabled:bg-white/8 disabled:opacity-60" />}</div></div>;
}
export const IDEAS = ["¿Qué tengo pendiente hoy?", "¿Cuánto dinero tengo disponible?", "Muéstrame el rendimiento de Agency OS.", "Organiza mi semana.", "¿Qué puedo hacer hoy para generar ingresos?", "Resume mis correos importantes."];
/** Asistente flotante disponible en todas las pantallas. */
export function Floating() {
  const a = useAssistant(), s = useShell(), path = usePathname(), on = s.assistant && path !== "/nexus"; const { data } = useApi<{ agents: Row[] }>(on ? "/api/agents" : null);
  useEffect(() => { if (!on) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[aria-modal=true]")) s.setAssistant(false); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [on, s]);
  if (path === "/nexus") return null;
  return <><AnimatePresence>{on && <motion.aside aria-label="Asistente NEXUS" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.98 }} transition={{ type: "spring", bounce: 0.14, duration: 0.42 }} style={{ transformOrigin: "bottom right" }} className="pane pane-solid fixed z-40 flex flex-col max-md:inset-x-2 max-md:top-3 max-md:bottom-[calc(84px+env(safe-area-inset-bottom))] md:right-6 md:bottom-6 md:h-[min(680px,calc(100dvh-110px))] md:w-[410px]">
      <div className="flex items-center gap-2 px-3 pt-3"><Orb state={a.state} level={a.level} flat={s.settings.performance} count={1600} className="size-12" /><select aria-label="Agente" value={a.agent} onChange={(e) => a.setAgent(e.target.value)} className="field h-9 w-auto max-w-44 border-transparent bg-transparent font-display text-[16px] font-semibold">{(data?.agents ?? [{ slug: a.agent, name: a.agent.toUpperCase() }]).map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select><div className="flex-1" /><Ico n="plus" label="Conversación nueva" onClick={a.fresh} /><Link href="/nexus" className="ico" aria-label="Abrir en pantalla completa" title="Abrir en pantalla completa"><I n="expand" /></Link><Ico n="x" label="Cerrar asistente" onClick={() => s.setAssistant(false)} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">{a.messages.length ? <Messages compact /> : <div className="flex h-full flex-col justify-end gap-2"><p className="mb-1 text-[#B4BACB]">¿En qué te ayudo?</p>{IDEAS.slice(0, 4).map((x) => <button key={x} type="button" onClick={() => a.send(x)} className="rounded-xl border bg-white/3 px-3.5 py-2.5 text-left text-[13.5px] transition-colors hover:bg-white/8">{x}</button>)}</div>}</div><div className="p-3 pt-0"><Composer autoFocus compact /></div></motion.aside>}</AnimatePresence>
    {!on && <button type="button" onClick={() => s.setAssistant(true)} aria-label="Abrir asistente NEXUS (Ctrl+J)" title="NEXUS (Ctrl+J)" className="fixed right-6 bottom-6 z-30 hidden size-14 place-items-center rounded-full border border-white/15 bg-obs/70 backdrop-blur-xl transition-transform hover:scale-106 active:scale-95 md:grid"><span aria-hidden className="size-9 rounded-full" style={{ background: "radial-gradient(circle at 34% 28%, #fff 0 3%, #B9A4FF 12%, #7950FF 42%, #3A1290 82%)", boxShadow: "0 0 26px -2px #7950FF" }} /></button>}</>;
}
