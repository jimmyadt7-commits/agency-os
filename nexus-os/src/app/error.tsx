"use client";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center bg-[#08090D] p-6 text-center text-[#F5F7FA]"><div className="grid justify-items-center gap-5"><p className="font-mono text-[64px] leading-none tracking-tight">Error</p><div><h1 className="font-display text-2xl font-semibold">Algo falló en esta pantalla</h1><p className="mt-2 max-w-[40ch] text-[#B4BACB]">Tus datos están guardados. Si se repite, revisa el registro del servidor{error.digest ? ` con el código ${error.digest}` : ""}.</p></div><button type="button" className="btn" onClick={reset}>Reintentar</button></div></main>;
}
