import { auth } from "@/auth";
import { demoDatasetList, isDemoUser } from "@/lib/demo-dashboard";
import { prisma } from "@dashboard/db";
import { redirect } from "next/navigation";
import { SourcesClient } from "./sources-client";

export default async function SourcesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const datasets = isDemoUser(session.user.id)
    ? demoDatasetList().map((dataset) => ({ id: dataset.id, name: dataset.name }))
    : await prisma.dataset.findMany({
        where: { ownerId: session.user.id },
        orderBy: { name: "asc" },
        select: { id: true, name: true }
      });

  return <SourcesClient datasets={datasets} />;
}
