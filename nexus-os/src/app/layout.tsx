import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";
export const metadata: Metadata = { title: { default: "NEXUS OS", template: "%s · NEXUS OS" }, description: "Sistema operativo personal inteligente", applicationName: "NEXUS OS", manifest: "/manifest.webmanifest", icons: { icon: "/icons/icon.svg", apple: "/icons/apple-180.png" }, appleWebApp: { capable: true, title: "NEXUS OS", statusBarStyle: "black-translucent" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#08090D", colorScheme: "dark", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default async function Root({ children }: { children: React.ReactNode }) {
  await connection(); // el nonce de la política de seguridad exige render por solicitud
  return <html lang="es-GT" suppressHydrationWarning><body className="font-sans">{children}</body></html>;
}
