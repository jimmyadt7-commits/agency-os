import { extractText, getDocumentProxy } from "unpdf";
import { AppError } from "../errors";
const TEXT = /^(text\/|application\/(json|xml|csv|x-yaml))/;
export const MAX_FILE = 15 * 1024 * 1024;
export const IMAGE = /^image\/(png|jpeg|webp|gif)$/;
/** Extrae texto real del archivo. No ejecuta nada del documento. */
export async function readDocument(name: string, mime: string, buf: Buffer): Promise<string> {
  let text = "";
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) {
    const pdf = await getDocumentProxy(new Uint8Array(buf)).catch(() => { throw new AppError("El PDF está dañado o protegido."); });
    text = (await extractText(pdf, { mergePages: true })).text;
    if (!text.trim()) throw new AppError("El PDF no contiene texto (parece escaneado). Súbelo como imagen.");
  } else if (/\.docx$/i.test(name)) text = (await (await import("mammoth")).extractRawText({ buffer: buf }).catch(() => { throw new AppError("No se pudo leer el documento de Word."); })).value;
  else if (TEXT.test(mime) || /\.(md|txt|csv|json|log|ya?ml|html?|[jt]sx?|py|sql)$/i.test(name)) text = buf.toString("utf8");
  else throw new AppError("Formato no admitido. Usa PDF, Word (.docx), texto, CSV, JSON, Markdown o imágenes.");
  text = text.replaceAll("\0", "").trim();
  if (!text) throw new AppError("El archivo está vacío.");
  return text.slice(0, 600_000);
}
