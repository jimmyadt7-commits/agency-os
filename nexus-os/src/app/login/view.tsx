"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { startAuthentication, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { Ambient, usePointerLight } from "@/components/shell";
import { Btn, Dots, Lab, Skel } from "@/components/ui";
import { api, useApi } from "@/components/api";
import { fmtTime, longDate, today } from "@/lib/time";
const Orb = dynamic(() => import("@/components/orb"), { ssr: false });
export function Login() {
  const { data, error: down } = useApi<{ setup: boolean; needsToken: boolean }>("/api/auth/state"), [f, setF] = useState({ name: "", email: "", password: "", again: "", token: "" }), [err, setErr] = useState(""), [busy, setBusy] = useState(""), [pk, setPk] = useState(false), [now, setNow] = useState("");
  usePointerLight(); useEffect(() => { setPk(browserSupportsWebAuthn()); const t = () => setNow(fmtTime(new Date())); t(); const i = setInterval(t, 5000); return () => clearInterval(i); }, []);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), setup = data?.setup;
  const go = async (k: string, fn: () => Promise<unknown>) => { setErr(""); setBusy(k); try { await fn(); location.href = "/"; } catch (e) { const m = (e as Error); setErr(m.name === "NotAllowedError" ? "No se completó la passkey." : m.message); setBusy(""); } };
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (setup && f.password !== f.again) return setErr("Las contraseñas no coinciden."); void go("clave", () => api(setup ? "/api/auth/setup" : "/api/auth/login", { body: setup ? { name: f.name, email: f.email, password: f.password, token: f.token || undefined } : { email: f.email, password: f.password } })); };
  const passkey = () => void go("passkey", async () => { const optionsJSON = await api<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/api/auth/passkeys/login"); await api("/api/auth/passkeys/login", { body: await startAuthentication({ optionsJSON }) }); });
  return <><Ambient /><main className="mx-auto grid min-h-dvh max-w-[1240px] items-center gap-6 px-5 py-8 lg:grid-cols-[1.15fr_1fr]">
    <div className="relative flex flex-col items-center lg:items-start"><Orb state={busy ? "pensando" : "reposo"} className="h-[38vh] w-full max-w-[560px] lg:h-[60vh]" /><div className="flex w-full items-end justify-between gap-4 max-lg:justify-center lg:-mt-6 lg:max-w-[560px]"><div><h1 className="text-[34px] leading-none font-semibold md:text-[46px]">NEXUS OS</h1><p className="mt-2 text-[#A9AFC0]">{longDate(today())}</p></div>{now && <Dots text={now} size={5} gap={2} label={`Hora de Guatemala ${now}`} className="max-lg:hidden" />}</div></div>
    <section className="pane mx-auto w-full max-w-[440px] p-6 md:p-8">{down ? <p role="alert">{down.message}</p> : !data ? <Skel className="h-72" /> : <form onSubmit={submit} className="grid gap-4"><div><h2 className="text-[22px] font-semibold">{setup ? "Crea tu acceso" : "Te damos la bienvenida"}</h2><p className="mt-1 text-[13.5px] text-[#A9AFC0]">{setup ? "Esta instalación es privada: sólo existirá una cuenta, la tuya." : "Entra a tu espacio privado."}</p></div>
      {setup && <Lab l="Nombre"><input className="field" required autoComplete="name" value={f.name} onChange={set("name")} /></Lab>}<Lab l="Correo"><input className="field" type="email" required autoComplete="username webauthn" value={f.email} onChange={set("email")} /></Lab><Lab l="Contraseña" hint={setup ? "Al menos 10 caracteres." : undefined}><input className="field" type="password" required minLength={setup ? 10 : undefined} autoComplete={setup ? "new-password" : "current-password"} value={f.password} onChange={set("password")} /></Lab>
      {setup && <Lab l="Repite la contraseña"><input className="field" type="password" required autoComplete="new-password" value={f.again} onChange={set("again")} /></Lab>}{setup && data.needsToken && <Lab l="Código de instalación" hint="Es el valor de NEXUS_SETUP_TOKEN en tu servidor."><input className="field" required value={f.token} onChange={set("token")} /></Lab>}
      {err && <p role="alert" className="text-[13.5px] text-bad">{err}</p>}<Btn main type="submit" busy={busy === "clave"} className="h-11!">{setup ? "Crear cuenta y entrar" : "Entrar"}</Btn>{!setup && pk && <Btn icon="fingerprint" busy={busy === "passkey"} className="h-11!" onClick={passkey}>Entrar con passkey</Btn>}</form>}</section></main></>;
}
