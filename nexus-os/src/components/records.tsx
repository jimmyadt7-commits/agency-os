"use client";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { ENTITIES, entity, optionOf, type EntityKey, type Field } from "@/lib/entities";
import { fmtDate, fmtDateTime, relDay, today } from "@/lib/time";
import { money, num } from "@/lib/money";
import { useApi, type Row } from "./api";
import { Bar, Btn, Chip, Empty, Loading, OptChip, Pane, Problem } from "./ui";
import { EntityForm } from "./form";
import { I } from "./icons";

export function useRefs(k: EntityKey) {
  const refs = [...new Set(entity(k).fields.filter((f) => f.ref && f.list).map((f) => f.ref!))], a = useApi<Row[]>(refs[0] ? `/api/data/${refs[0]}?limit=1000` : null), b = useApi<Row[]>(refs[1] ? `/api/data/${refs[1]}?limit=1000` : null);
  return useMemo(() => { const m = new Map<string, string>(); [a.data, b.data].forEach((xs, i) => xs?.forEach((r) => m.set(r.id, r[ENTITIES[refs[i] as EntityKey].title]))); return m; }, [a.data, b.data, refs.join()]); // eslint-disable-line react-hooks/exhaustive-deps
}
export function Cell({ f, r, refs }: { f: Field; r: Row; refs: Map<string, string> }): ReactNode {
  const v = r[f.key]; if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return <span className="text-[#6F7689]">—</span>;
  switch (f.type) {
    case "money": return <span className="num">{money(v, r.currency)}</span>; case "percent": return <span className="flex items-center gap-2"><span className="w-16"><Bar value={v} label={f.label} /></span><span className="num text-[12px]">{v}%</span></span>;
    case "date": return <span title={fmtDate(v)} className="num text-[13px]">{fmtDate(v)}</span>; case "datetime": return <span className="num text-[13px]">{fmtDateTime(v)}</span>; case "time": return <span className="num">{String(v).slice(0, 5)}</span>;
    case "select": return <OptChip o={optionOf(f, v)} />; case "bool": return v ? <I n="checkCircle" className="text-good" aria-label="Sí" aria-hidden={false} /> : <span className="text-[#8E95A7]">No</span>; case "ref": return refs.get(v) ?? "—"; case "rating": return <span className="num">{v}/5</span>;
    case "tags": return <span className="flex flex-wrap gap-1">{(v as string[]).slice(0, 4).map((t) => <Chip key={t}>{t}</Chip>)}{v.length > 4 && <span className="text-[12px] text-tita">+{v.length - 4}</span>}</span>; case "url": return <a href={v} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="text-[#C4B5FD] underline underline-offset-3">{new URL(v).hostname.replace(/^www\./, "")}</a>;
    case "number": return <span className="num">{num(v) === String(v) ? v : Number(v).toLocaleString("es-GT")}</span>; default: return <span className="line-clamp-2">{String(v)}</span>;
  }
}
/** Lista universal: tabla en escritorio y tarjetas en móvil, con búsqueda, filtros y edición. */
export function Records({ k, where = {}, preset, filters, extra, cols, onRow, actions, title }: { k: EntityKey; where?: Record<string, string>; preset?: Row; filters?: string[]; extra?: ReactNode; cols?: string[]; onRow?: (r: Row) => void; actions?: (r: Row) => ReactNode; title?: string }) {
  const e = entity(k), [q, setQ] = useState(""), dq = useDeferredValue(q), [w, setW] = useState<Record<string, string>>({}), [edit, setEdit] = useState<Row | null | undefined>(), refs = useRefs(k), [max, setMax] = useState(60);
  const qs = new URLSearchParams([...Object.entries({ ...where, ...w }).filter(([, v]) => v).map(([a, b]) => [`w.${a}`, b]), ...(dq ? [["q", dq]] : [])]).toString(), { data, error, mutate, isLoading } = useApi<Row[]>(`/api/data/${k}${qs ? `?${qs}` : ""}`);
  const fs = cols ? cols.map((c) => e.fields.find((f) => f.key === c)!) : e.fields.filter((f) => f.list), head = fs.find((f) => f.key === e.title) ?? fs[0]!, rest = fs.filter((f) => f !== head), filtered = !!dq || Object.values(w).some(Boolean);
  const open = (r: Row) => (onRow ? onRow(r) : setEdit(r)), late = (r: Row, f: Field) => ["due_on", "next_due", "next_charge"].includes(f.key) && r[f.key] && r[f.key] < today() && !r.done && !["entregado", "pagado", "pagada", "lograda", "aceptado"].includes(r.status);
  return <Pane className="overflow-hidden" aria-label={title ?? e.label}>
    <div className="flex flex-wrap items-center gap-2 border-b p-3">
      {e.search && <label className="relative min-w-40 flex-1 md:max-w-72"><span className="sr-only">Buscar en {e.label}</span><I n="search" size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-tita" /><input className="field pl-9" type="search" placeholder="Buscar" value={q} onChange={(x) => setQ(x.target.value)} /></label>}
      {filters?.map((fk) => { const f = e.fields.find((x) => x.key === fk)!; return <select key={fk} aria-label={f.label} className="field w-auto max-w-44" value={w[fk] ?? ""} onChange={(x) => setW({ ...w, [fk]: x.target.value })}><option value="">{f.label}: todo</option>{f.options!.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>; })}
      <div className="ml-auto flex items-center gap-2">{extra}<Btn main icon="plus" onClick={() => setEdit(null)}><span>{e.fem ? "Nueva" : "Nuevo"}<span className="hidden lg:inline"> {e.one}</span></span></Btn></div></div>
    {error ? <div className="p-4"><Problem error={error} retry={() => void mutate()} /></div> : isLoading && !data ? <div className="p-4"><Loading /></div> : !data?.length ? <Empty icon="folder" action={!filtered && <Btn sm icon="plus" onClick={() => setEdit(null)}>Agregar {e.one}</Btn>}>{filtered ? "Nada coincide con tu búsqueda." : e.empty}</Empty> : <>
      <div className="hidden overflow-x-auto md:block"><table className="w-full text-left"><thead><tr className="text-[12.5px] text-[#A9AFC0]">{[head, ...rest].map((f) => <th key={f.key} className={`px-4 py-2.5 font-medium whitespace-nowrap ${["money", "number"].includes(f.type) ? "text-right" : ""}`}>{f.label}</th>)}{actions && <th className="w-px"><span className="sr-only">Acciones</span></th>}</tr></thead>
        <tbody>{data.slice(0, max).map((r) => <tr key={r.id} className="group border-t transition-colors hover:bg-white/4"><td className="max-w-80 px-4 py-3"><button type="button" onClick={() => open(r)} className="text-left font-medium hover:underline hover:underline-offset-4">{head.type === "ref" || head.type === "date" ? <Cell f={head} r={r} refs={refs} /> : String(r[head.key] || (head.key === "title" && r.body ? String(r.body).slice(0, 60) : "Sin descripción"))}</button></td>{rest.map((f) => <td key={f.key} className={`px-4 py-3 align-middle ${["money", "number"].includes(f.type) ? "text-right" : ""} ${late(r, f) ? "text-bad" : "text-[#D5D9E4]"}`}><Cell f={f} r={r} refs={refs} /></td>)}{actions && <td className="px-3 whitespace-nowrap">{actions(r)}</td>}</tr>)}</tbody></table></div>
      <ul className="divide-y divide-white/7 md:hidden">{data.slice(0, max).map((r) => <li key={r.id} className="flex items-start gap-2 p-3.5"><button type="button" className="min-w-0 flex-1 text-left" onClick={() => open(r)}><span className="block font-medium">{head.type === "ref" || head.type === "date" ? <Cell f={head} r={r} refs={refs} /> : String(r[head.key] || "Sin descripción")}</span><span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-[#C5CAD8]">{rest.filter((f) => r[f.key] !== null && r[f.key] !== "" && !(Array.isArray(r[f.key]) && !r[f.key].length) && f.type !== "url").map((f) => <span key={f.key} className={late(r, f) ? "text-bad" : ""}>{["select", "money", "percent"].includes(f.type) ? null : <span className="text-[#8E95A7]">{f.label} </span>}<Cell f={f} r={r} refs={refs} /></span>)}</span></button>{actions?.(r)}</li>)}</ul>{data.length > max && <div className="grid justify-items-center border-t p-3"><Btn sm onClick={() => setMax(max + 120)}>Mostrar más, quedan {data.length - max}</Btn></div>}</>}
    <EntityForm k={k} row={edit} preset={preset} open={edit !== undefined} onClose={() => setEdit(undefined)} /></Pane>;
}
export const due = (d?: string | null) => (d ? relDay(d) : "");
