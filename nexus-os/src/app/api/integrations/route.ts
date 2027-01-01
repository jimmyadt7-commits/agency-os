import { route } from "@/lib/http";
import { listIntegrations, redirectUri } from "@/lib/integrations";
export const GET = route(async ({ ctx }) => ({ redirect: redirectUri(), items: await listIntegrations(ctx) }));
