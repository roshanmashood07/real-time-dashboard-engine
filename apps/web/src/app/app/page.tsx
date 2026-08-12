import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { DashboardClient } from "./dashboard-client";

export default async function AppPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return <DashboardClient userName={session.user.name ?? "Demo"} />;
}
