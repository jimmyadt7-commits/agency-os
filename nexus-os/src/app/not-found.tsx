import Link from "next/link";
export const metadata = { title: "No encontrada" };
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center bg-[#08090D] p-6 text-center text-[#F5F7FA]"><div className="grid justify-items-center gap-5"><p className="font-mono text-[64px] leading-none tracking-tight">404</p><div><h1 className="font-display text-2xl font-semibold">Esta pantalla no existe</h1><p className="mt-2 max-w-[40ch] text-[#B4BACB]">Puede que el enlace haya cambiado. Tus datos están intactos.</p></div><Link href="/" className="btn">Volver al inicio</Link></div></main>;
}
