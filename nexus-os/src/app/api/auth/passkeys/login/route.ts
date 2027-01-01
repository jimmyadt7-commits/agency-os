import { z } from "zod";
import { generateAuthenticationOptions, verifyAuthenticationResponse, type AuthenticationResponseJSON, type AuthenticatorTransport } from "@simplewebauthn/server";
import { audit, sql } from "@/lib/db";
import { env } from "@/lib/env";
import { allow, clientMeta, createSession } from "@/lib/auth";
import { open_, AppError } from "@/lib/http";
const rp = () => new URL(env.appUrl).hostname;
export const GET = open_(async () => {
  if (!(await allow(`passkey:${(await clientMeta()).ip}`, 30, 15))) throw new AppError("Demasiados intentos. Espera unos minutos.", 429);
  const o = await generateAuthenticationOptions({ rpID: rp(), userVerification: "required" }); await sql`insert into nexus.challenges (purpose, value) values ('passkey:entrar', ${o.challenge})`; return o;
});
export const POST = open_(async ({ body }) => {
  const response = (await body(z.looseObject({ id: z.string() }))) as unknown as AuthenticationResponseJSON, ch = JSON.parse(Buffer.from(response.response.clientDataJSON, "base64url").toString()).challenge as string;
  const [c] = await sql`delete from nexus.challenges where purpose = 'passkey:entrar' and value = ${ch} and expires_at > now() returning value`, [k] = await sql`select * from nexus.passkeys where id = ${response.id}`;
  if (!c || !k) throw new AppError("Passkey no reconocida", 401);
  const v = await verifyAuthenticationResponse({ response, expectedChallenge: ch, expectedOrigin: env.appUrl, expectedRPID: rp(), requireUserVerification: true, credential: { id: k.id, publicKey: new Uint8Array(k.public_key), counter: k.counter, transports: k.transports as AuthenticatorTransport[] } }).catch(() => null);
  if (!v?.verified) throw new AppError("No se pudo verificar la passkey", 401);
  await sql`update nexus.passkeys set counter = ${v.authenticationInfo.newCounter}, last_used = now() where id = ${k.id}`;
  await createSession(k.user_id, "passkey"); await audit({ userId: k.user_id, demo: false, ip: (await clientMeta()).ip }, "iniciar sesión", undefined, null, { metodo: "passkey" });
});
