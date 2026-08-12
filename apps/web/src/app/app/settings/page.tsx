import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { demoSettings } from "@/lib/demo-product";
import { prisma } from "@dashboard/db";
import { redirect } from "next/navigation";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const preferences = isDemoUser(session.user.id)
    ? demoSettings()
    : await prisma.userPreference.upsert({
        where: { userId: session.user.id },
        update: {},
        create: { userId: session.user.id }
      });

  return (
    <SettingsClient
      initialData={{
        preferences,
        user: {
          email: session.user.email,
          name: session.user.name
        }
      }}
    />
  );
}
