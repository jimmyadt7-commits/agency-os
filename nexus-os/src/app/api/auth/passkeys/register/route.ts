import { z } from "zod";
import { generateRegistrationOptions, verifyRegistrationResponse, type RegistrationResponseJSON, type AuthenticatorTransport } from "@simplewebauthn/server";
import { audit, sql } from "@/lib/db";
import { env } from "@/lib/env";
import { route, AppError } from "@/lib/http";
const rp = () => new URL(env.appUrl).hostname;
export const GET = route(async ({ user }) => {
  const have = await sql`select id, transports from nexus.passkeys where user_id = ${user.id}`;
  const o = await generateRegistrationOptions({ rpName: "NEXUS OS", rpID: rp(), userName: user.email, userDisplayName: user.name, userID: new TextEncoder().encode(user.id), attestationType: "none", excludeCredentials: have.map((k) => ({ id: k.id, transports: k.transports as AuthenticatorTransport[] })), authenticatorSelection: { residentKey: "required", userVerification: "required" } });
  await sql`insert into nexus.challenges (purpose, value, user_id) values ('passkey:alta', ${o.challenge}, ${user.id})`; return o;
});
export const POST = route(async ({ user, body, ctx }) => {
  const b = await body(z.object({ name: z.string().trim().min(1).max(60), response: z.looseObject({ id: z.string() }) })), response = b.response as unknown as RegistrationResponseJSON;
  const ch = JSON.parse(Buffer.from(response.response.clientDataJSON, "base64url").toString()).challenge as string;
  const [c] = await sql`delete from nexus.challenges where purpose = 'passkey:alta' and value = ${ch} and user_id = ${user.id} and expires_at > now() returning value`;
  if (!c) throw new AppError("La solicitud venció. Inténtalo de nuevo.");
  const v = await verifyRegistrationResponse({ response, expectedChallenge: ch, expectedOrigin: env.appUrl, expectedRPID: rp(), requireUserVerification: true }).catch(() => null);
  if (!v?.verified || !v.registrationInfo) throw new AppError("No se pudo verificar la passkey");
  const k = v.registrationInfo.credential;
  await sql`insert into nexus.passkeys (id, user_id, name, public_key, counter, transports) values (${k.id}, ${user.id}, ${b.name}, ${Buffer.from(k.publicKey)}, ${k.counter}, ${k.transports ?? []})`; await audit(ctx, "agregar passkey", undefined, null, { nombre: b.name });
});
