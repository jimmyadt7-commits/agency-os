import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

const SCRYPT = { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 };
const derive = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(pw.normalize("NFKC"), salt, 32, SCRYPT, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(pw, salt)).toString("base64")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  return timingSafeEqual(await derive(pw, Buffer.from(salt, "base64")), Buffer.from(hash, "base64"));
}
export const sha256 = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const safeEqual = (a: string, b: string) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));

/** AES-256-GCM: v1.iv.tag.datos. `aad` ata el secreto a su dueño y uso para que no pueda moverse de fila. */
export function seal(data: string | Buffer, aad: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", env.masterKey, iv).setAAD(Buffer.from(aad));
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
}
export function open(box: Buffer, aad: string) {
  if (box[0] !== 1) throw new Error("Formato de cifrado desconocido");
  const d = createDecipheriv("aes-256-gcm", env.masterKey, box.subarray(1, 13)).setAAD(Buffer.from(aad)).setAuthTag(box.subarray(13, 29));
  return Buffer.concat([d.update(box.subarray(29)), d.final()]);
}
export const sealJson = (v: unknown, aad: string) => seal(JSON.stringify(v), aad).toString("base64");
export const openJson = <T = Record<string, string>>(v: string, aad: string): T => JSON.parse(open(Buffer.from(v, "base64"), aad).toString("utf8"));
