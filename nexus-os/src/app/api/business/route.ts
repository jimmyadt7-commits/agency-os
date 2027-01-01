import { business } from "@/lib/insights";
import { route } from "@/lib/http";
export const GET = route(async ({ ctx }) => business(ctx));
