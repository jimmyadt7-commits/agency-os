import { z } from "zod";
import { as, audit } from "@/lib/db";
import { route, AppError } from "@/lib/http";
import { MAX_FILE, readDocument } from "@/lib/ai/documents";
import { indexDocument } from "@/lib/ai/memory";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select id, name, mime, bytes, status, length(content)::int as chars, created_at from nexus.documents order by created_at desc limit 200`));
export const POST = route(async ({ ctx, req }) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 100_000) throw new AppError("El archivo supera 15 MB", 413);
  const f = (await req.formData()).get("file");
  if (!(f instanceof File)) throw new AppError("Falta el archivo"); if (f.size > MAX_FILE) throw new AppError("El archivo supera 15 MB", 413);
  const name = f.name.slice(0, 200), text = (await readDocument(name, f.type, Buffer.from(await f.arrayBuffer()))).replace(/\u0000/g, "");
  if (!text.trim()) throw new AppError("No encontré texto en el archivo. Si es un escaneo, súbelo como imagen.");
  const [d] = await as(ctx, (tx) => tx`insert into nexus.documents (name, mime, bytes, content) values (${name}, ${f.type || "text/plain"}, ${f.size}, ${text}) returning id, name, mime, bytes, created_at`);
  await indexDocument(ctx, d!.id, text); await audit(ctx, "subir", "documents", d!.id, { titulo: name }); return d;
});
export const DELETE = route(async ({ ctx, q }) => { await as(ctx, (tx) => tx`delete from nexus.documents where id = ${z.uuid().parse(q.get("id"))}`); });
