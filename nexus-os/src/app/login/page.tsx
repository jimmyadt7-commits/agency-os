import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Login } from "./view";
export const metadata: Metadata = { title: "Entrar" };
export default async function Page() { if (await currentUser()) redirect("/"); return <Login />; }
