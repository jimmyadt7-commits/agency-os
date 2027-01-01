import { route } from "@/lib/http";
import { weather } from "@/lib/weather";
export const GET = route(async ({ user }) => weather(user.settings.city));
