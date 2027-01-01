import { NextResponse, type NextRequest } from "next/server";
/** Cabeceras de seguridad con nonce por respuesta y redirección temprana. La sesión se valida siempre en el servidor. */
export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname, has = req.cookies.has("__Host-nexus") || req.cookies.has("nexus_session");
  if (!has && path !== "/login") { const u = req.nextUrl.clone(); u.pathname = "/login"; u.search = ""; return NextResponse.redirect(u); }
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV !== "production", https = (process.env.APP_URL ?? "").startsWith("https://");
  const csp = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob: https:`, `font-src 'self' data:`, `media-src 'self' blob:`, `connect-src 'self'${dev ? " ws: http://localhost:*" : ""}`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, ...(https ? ["upgrade-insecure-requests"] : [])].join("; ");
  const h = new Headers(req.headers); h.set("x-nonce", nonce); h.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers: h } });
  res.headers.set("content-security-policy", csp); res.headers.set("x-content-type-options", "nosniff"); res.headers.set("referrer-policy", "strict-origin-when-cross-origin"); res.headers.set("x-frame-options", "DENY");
  res.headers.set("permissions-policy", "camera=(), geolocation=(), microphone=(self), payment=(), usb=()"); if (https) res.headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  return res;
}
export const config = { matcher: ["/((?!api/|_next/|icons/|sw.js|manifest.webmanifest|offline.html|favicon.ico).*)"] };
