import { endSession } from "@/lib/auth";
import { open_ } from "@/lib/http";
export const POST = open_(async () => { await endSession(); });
