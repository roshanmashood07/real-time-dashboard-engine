import { auth } from "@/auth";
import { demoDatasetFull, isDemoUser } from "@/lib/demo-dashboard";
import { inferSchema, objectFromJson } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { notFound, redirect } from "next/navigation";
import { DatasetDetailClient } from "./dataset-detail-client";

export default async function DatasetDetailPage({
  params
}: {
  params: Promise<{ datasetId: string }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const { datasetId } = await params;

  if (isDemoUser(session.user.id)) {
    const details = demoDatasetFull(datasetId);

    if (!details) {
      notFound();
    }

    return (
      <DatasetDetailClient
        initialData={{
          ...details,
          schema: inferSchema(details.records)
        }}
      />
    );
  }

  const dataset = await prisma.dataset.findFirst({
    where: { id: datasetId, ownerId: session.user.id },
    include: {
      _count: { select: { records: true } },
      activityLogs: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          createdAt: true,
          message: true,
          type: true
        }
      },
      records: {
        orderBy: { timestamp: "desc" },
        take: 1000,
        select: {
          id: true,
          createdAt: true,
          dimensions: true,
          metrics: true,
          payload: true,
          timestamp: true
        }
      }
    }
  });

  if (!dataset) {
    notFound();
  }

  const records = dataset.records.map((record) => ({
    ...record,
    createdAt: record.createdAt.toISOString(),
    dimensions: objectFromJson(record.dimensions),
    metrics: objectFromJson(record.metrics),
    payload: objectFromJson(record.payload),
    timestamp: record.timestamp.toISOString()
  }));

  return (
    <DatasetDetailClient
      initialData={{
        dataset: {
          id: dataset.id,
          name: dataset.name,
          description: dataset.description,
          sourceType: dataset.sourceType,
          createdAt: dataset.createdAt.toISOString(),
          updatedAt: dataset.updatedAt.toISOString(),
          _count: dataset._count
        },
        activityLogs: dataset.activityLogs.map((activity) => ({
          ...activity,
          createdAt: activity.createdAt.toISOString()
        })),
        records,
        schema: inferSchema(records)
      }}
    />
  );
}
