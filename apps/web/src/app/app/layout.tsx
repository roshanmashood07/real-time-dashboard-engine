import { auth, signOut } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { redirect } from "next/navigation";

async function signOutAction() {
  "use server";

  await signOut({
    redirectTo: "/login"
  });
}

export default async function DashboardLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <AppShell
      signOutAction={signOutAction}
      user={{
        email: session.user.email,
        name: session.user.name
      }}
    >
      {children}
    </AppShell>
  );
}
