import { as, audit } from "@/lib/db";
import { backup } from "@/lib/backup";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => as(ctx, (tx) => tx`select id, file, bytes, rows, sha256, created_at from nexus.backups order by created_at desc`));
export const POST = route(async ({ ctx }) => { const b = await backup(ctx); await audit(ctx, "respaldo", "backups", b.id, { filas: b.rows }); return b; });
