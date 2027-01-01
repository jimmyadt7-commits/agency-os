"use client";
import { useEffect, useMemo, useState } from "react";
import { ENTITIES, entity, type EntityKey, type Field } from "@/lib/entities";
import { fmtTime, parts, today, toUtc } from "@/lib/time";
import { money } from "@/lib/money";
import { api, touch, useApi, type Row } from "./api";
import { Btn, Ico, Lab, Modal, Switch, useUI } from "./ui";
import { I } from "./icons";

export const toLocal = (v?: string | null) => (v ? `${parts(v).day}T${fmtTime(v)}` : "");
export const fromLocal = (v: string) => (v ? toUtc(v.slice(0, 10), v.slice(11, 16)).toISOString() : null);
const initial = (k: EntityKey, v: Row) => Object.fromEntries(entity(k).fields.map((f) => [f.key, v[f.key] ?? (f.default === "hoy" ? today() : f.default) ?? (f.type === "tags" || f.type === "items" || f.type === "steps" ? [] : f.type === "bool" ? false : "")]));

function Ref({ f, value, onChange }: { f: Field; value: string; onChange: (v: string) => void }) {
  const w = Object.entries(f.refFilter ?? {}).map(([k, v]) => `&w.${k}=${v}`).join(""), { data } = useApi<Row[]>(`/api/data/${f.ref}?limit=500${w}`), t = ENTITIES[f.ref as EntityKey].title;
  return <select className="field" value={value ?? ""} onChange={(e) => onChange(e.target.value)}><option value="">{f.required ? "Elige…" : "Ninguno"}</option>{data?.map((r) => <option key={r.id} value={r.id}>{r[t]}{r.kind && f.ref === "categories" ? ` (${r.kind})` : ""}</option>)}</select>;
}
function Tags({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState(""); const add = () => { const x = t.split(",").map((s) => s.trim()).filter(Boolean); if (x.length) onChange([...new Set([...value, ...x])]); setT(""); };
  return <div className="field flex h-auto min-h-10 flex-wrap items-center gap-1.5 py-1.5">{value.map((x) => <span key={x} className="chip pr-1">{x}<button type="button" aria-label={`Quitar ${x}`} className="grid size-5 place-items-center rounded-full hover:bg-white/15" onClick={() => onChange(value.filter((y) => y !== x))}><I n="x" size={10} /></button></span>)}<input className="min-w-24 flex-1 bg-transparent outline-none" value={t} placeholder={value.length ? "" : "Escribe y presiona Enter"} onChange={(e) => setT(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } if (e.key === "Backspace" && !t) onChange(value.slice(0, -1)); }} /></div>;
}
function Items({ value, onChange, currency }: { value: Row[]; onChange: (v: Row[]) => void; currency: string }) {
  const set = (i: number, x: Row) => onChange(value.map((r, j) => (j === i ? { ...r, ...x } : r)));
  return <div className="grid grid-cols-1 gap-2">{value.map((r, i) => <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_76px_120px_auto]"><input className="field col-span-2 sm:col-span-1" aria-label={`Concepto ${i + 1}`} placeholder="Concepto" value={r.desc} onChange={(e) => set(i, { desc: e.target.value })} /><div className="col-span-1 grid grid-cols-2 gap-2 sm:contents"><input className="field num" aria-label="Cantidad" type="number" min="0" step="any" value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} /><input className="field num" aria-label="Precio" type="number" min="0" step="0.01" value={r.price} onChange={(e) => set(i, { price: e.target.value })} /></div><Ico n="trash" size={15} label="Quitar concepto" onClick={() => onChange(value.filter((_, j) => j !== i))} /></div>)}
    <div className="flex items-center justify-between"><Btn sm icon="plus" onClick={() => onChange([...value, { desc: "", qty: 1, price: 0 }])}>Agregar concepto</Btn>{value.length > 0 && <span className="num text-[13px] text-[#C5CAD8]">{money(value.reduce((s, r) => s + Number(r.qty || 0) * Number(r.price || 0), 0), currency)}</span>}</div></div>;
}
function Steps({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return <div className="grid grid-cols-1 gap-2">{value.map((s, i) => <div key={i} className="flex gap-2"><input className="field" aria-label={`Paso ${i + 1}`} value={s} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} /><Ico n="trash" size={15} label="Quitar paso" onClick={() => onChange(value.filter((_, j) => j !== i))} /></div>)}<Btn sm icon="plus" className="justify-self-start" onClick={() => onChange([...value, ""])}>Agregar paso</Btn></div>;
}
function Control({ f, v, set, all }: { f: Field; v: unknown; set: (v: unknown) => void; all: Row }) {
  const s = String(v ?? ""), txt = (type: string, x: Row = {}) => <input className="field" type={type} value={s} required={f.required} onChange={(e) => set(e.target.value)} {...x} />;
  switch (f.type) {
    case "textarea": return <textarea className="field" rows={3} value={s} onChange={(e) => set(e.target.value)} />; case "markdown": return <textarea className="field font-mono text-[13px]" rows={8} value={s} required={f.required} onChange={(e) => set(e.target.value)} />;
    case "number": case "percent": return txt("number", { min: f.min, max: f.max, step: "any", inputMode: "decimal", className: "field num" }); case "money": return txt("number", { step: "0.01", inputMode: "decimal", placeholder: "0.00", className: "field num" });
    case "date": return txt("date"); case "time": return txt("time"); case "url": return txt("url", { placeholder: "https://" }); case "email": return txt("email");
    case "datetime": return <input className="field" type="datetime-local" required={f.required} value={s} onChange={(e) => set(e.target.value)} />;
    case "select": return <select className="field" value={s} onChange={(e) => set(e.target.value)}>{f.options!.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>;
    case "rating": return <div className="flex gap-1.5" role="radiogroup" aria-label={f.label}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={Number(v) === n} onClick={() => set(Number(v) === n && !f.required ? "" : n)} className={`num h-10 flex-1 rounded-xl border transition-colors ${Number(v) >= n ? "border-white/25 bg-vio text-white" : "border-white/12 bg-white/5 text-[#A9AFC0]"}`}>{n}</button>)}</div>;
    case "ref": return <Ref f={f} value={s} onChange={set} />; case "tags": return <Tags value={(v as string[]) ?? []} onChange={set} />; case "items": return <Items value={(v as Row[]) ?? []} onChange={set} currency={all.currency} />; case "steps": return <Steps value={(v as string[]) ?? []} onChange={set} />;
    default: return txt("text");
  }
}
export function EntityForm({ k, row, preset, open, onClose, onSaved }: { k: EntityKey; row?: Row | null; preset?: Row; open: boolean; onClose: () => void; onSaved?: (r: Row) => void }) {
  const e = entity(k), base = useMemo(() => { const v = initial(k, { ...preset, ...row }); for (const f of e.fields) if (f.type === "datetime") v[f.key] = toLocal(v[f.key] as string); else if (f.type === "time") v[f.key] = String(v[f.key] ?? "").slice(0, 5); return v; }, [k, row, preset, e.fields]);
  const [v, setV] = useState<Row>(base), [err, setErr] = useState(""), [busy, setBusy] = useState(false), ui = useUI();
  useEffect(() => { if (open) { setV(base); setErr(""); } }, [open, base]);
  const dirty = JSON.stringify(v) !== JSON.stringify(base);
  const close = async () => { if (!dirty || (await ui.ask({ title: "¿Descartar cambios?", detail: "Lo que escribiste no se guardará.", yes: "Descartar", bad: true }))) onClose(); };
  async function save(ev?: React.FormEvent) {
    ev?.preventDefault(); setErr("");
    for (const f of e.fields) if (f.required && (v[f.key] === "" || v[f.key] == null)) return setErr(`Falta completar: ${f.label}`);
    const body: Row = {}; for (const f of e.fields) { let x = v[f.key]; if (f.type === "datetime") x = fromLocal(x); if (f.type === "items") x = x.filter((i: Row) => i.desc.trim()); if (f.type === "steps") x = x.filter((i: string) => i.trim()); if (row && JSON.stringify(x) === JSON.stringify(row[f.key] ?? (x === "" ? "" : undefined))) continue; body[f.key] = x === "" ? null : x; }
    setBusy(true);
    try { const r = await api<Row>(row ? `/api/data/${k}/${row.id}` : `/api/data/${k}`, { method: row ? "PATCH" : "POST", body }); touch(k); ui.toast(row ? "Cambios guardados" : `${e.one[0]!.toUpperCase()}${e.one.slice(1)} ${e.fem ? "creada" : "creado"}`); onSaved?.(r); onClose(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  const del = async () => { if (!(await ui.ask({ title: `¿Eliminar ${e.fem ? "esta" : "este"} ${e.one}?`, detail: String(row![e.title] ?? "") || "Esta acción no se puede deshacer.", yes: "Eliminar", bad: true }))) return; if (await ui.run(() => api(`/api/data/${k}/${row!.id}`, { method: "DELETE" }), "Eliminado")) { touch(k); onClose(); } };
  return <Modal open={open} onClose={() => void close()} title={row ? `Editar ${e.one}` : `${e.fem ? "Nueva" : "Nuevo"} ${e.one}`} foot={<>{row && <Btn bad icon="trash" className="mr-auto" onClick={del}>Eliminar</Btn>}<Btn onClick={() => void close()}>Cancelar</Btn><Btn main busy={busy} onClick={() => void save()}>{row ? "Guardar cambios" : "Guardar"}</Btn></>}>
    <form onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">{e.fields.map((f) => f.type === "bool" ? <div key={f.key} className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2"><span className="text-[13px] font-medium">{f.label}</span><Switch label={f.label} on={!!v[f.key]} onChange={(x) => setV({ ...v, [f.key]: x })} /></div>
      : f.type === "rating" || f.type === "tags" || f.type === "items" || f.type === "steps" ? <div key={f.key} className={f.wide || f.type === "tags" ? "sm:col-span-2" : ""}><p className="mb-1.5 text-[13px] font-medium text-[#C5CAD8]">{f.label}</p><Control f={f} v={v[f.key]} all={v} set={(x) => setV((o) => ({ ...o, [f.key]: x }))} />{f.hint && <p className="mt-1 text-[12px] text-[#8E95A7]">{f.hint}</p>}</div>
      : <Lab key={f.key} l={f.required ? `${f.label} *` : f.label} hint={f.hint} wide={f.wide}><Control f={f} v={v[f.key]} all={v} set={(x) => setV((o) => ({ ...o, [f.key]: x }))} /></Lab>)}<button type="submit" hidden />{err && <p role="alert" className="text-[13px] text-bad sm:col-span-2">{err}</p>}</form></Modal>;
}
