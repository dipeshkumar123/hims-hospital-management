import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  // Only skip the login form when the session belongs to an active user.
  const user = await getAuthUser();
  if (user) redirect("/dashboard");
  return <LoginForm />;
}
