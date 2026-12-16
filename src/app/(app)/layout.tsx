import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Validate the session against the database so deleted or deactivated users lose access.
  const user = await getAuthUser();
  if (!user) redirect("/login");
  return <AppShell user={user}>{children}</AppShell>;
}
