import { auth } from "@/auth";
import { demoDatasetList, isDemoUser } from "@/lib/demo-dashboard";
import { prisma } from "@dashboard/db";
import { redirect } from "next/navigation";
import { DataIngestionClient } from "./data-ingestion-client";

export default async function DataIngestionPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  let databaseUnavailable = false;
  const datasets = isDemoUser(session.user.id)
    ? demoDatasetList()
    : await prisma.dataset.findMany({
        where: { ownerId: session.user.id },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          description: true,
          sourceType: true,
          createdAt: true,
          _count: {
            select: { records: true }
          }
        }
      }).catch((error) => {
        console.error("Dataset list failed", error);
        databaseUnavailable = true;
        return [];
      });

  const serializedDatasets = datasets.map((dataset) => ({
    ...dataset,
    createdAt:
      dataset.createdAt instanceof Date
        ? dataset.createdAt.toISOString()
        : dataset.createdAt
  }));

  return (
    <>
      {databaseUnavailable ? (
        <div className="mb-5 rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] px-4 py-3 text-sm text-[var(--warning)]">
          Database is not available. Start PostgreSQL, then run npm run
          prisma:migrate.
        </div>
      ) : null}

      <DataIngestionClient initialDatasets={serializedDatasets} />
    </>
  );
}
