import { auth } from "@/auth";
import {
  deleteDemoDataset,
  demoDatasetFull,
  isDemoUser,
  updateDemoDataset
} from "@/lib/demo-dashboard";
import { inferSchema, logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { datasetId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const details = demoDatasetFull(datasetId);

    if (!details) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json({
      ...details,
      schema: inferSchema(details.records)
    });
  }

  try {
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
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json({
      dataset: {
        id: dataset.id,
        name: dataset.name,
        description: dataset.description,
        sourceType: dataset.sourceType,
        createdAt: dataset.createdAt,
        updatedAt: dataset.updatedAt,
        _count: dataset._count
      },
      activityLogs: dataset.activityLogs,
      records: dataset.records,
      schema: inferSchema(dataset.records)
    });
  } catch (error) {
    console.error("Dataset detail failed", error);
    return NextResponse.json(
      { error: "Dataset could not be loaded." },
      { status: 503 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    name?: unknown;
    description?: unknown;
  } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description =
    typeof body?.description === "string" && body.description.trim()
      ? body.description.trim()
      : null;

  if (!name) {
    return badRequest("Dataset name is required.");
  }

  if (name.length > 120) {
    return badRequest("Dataset name must be 120 characters or fewer.");
  }

  const { datasetId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const dataset = updateDemoDataset(datasetId, { description, name });

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json({ dataset });
  }

  try {
    const existing = await prisma.dataset.findFirst({
      where: { id: datasetId, ownerId: session.user.id },
      select: { id: true }
    });

    if (!existing) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    const dataset = await prisma.dataset.update({
      where: { id: existing.id },
      data: { description, name },
      select: {
        id: true,
        name: true,
        description: true,
        sourceType: true,
        createdAt: true,
        updatedAt: true
      }
    });

    await logActivity({
      datasetId: dataset.id,
      message: `Dataset ${dataset.name} updated.`,
      ownerId: session.user.id,
      type: "DATASET_UPDATED"
    });

    return NextResponse.json({ dataset });
  } catch (error) {
    console.error("Dataset update failed", error);
    return NextResponse.json(
      { error: "Dataset could not be updated." },
      { status: 503 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { datasetId } = await context.params;

  if (isDemoUser(session.user.id)) {
    if (!deleteDemoDataset(datasetId)) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  }

  try {
    const dataset = await prisma.dataset.findFirst({
      where: {
        id: datasetId,
        ownerId: session.user.id
      },
      select: { id: true }
    });

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    await prisma.dataset.delete({
      where: { id: dataset.id }
    });

    await logActivity({
      message: "Dataset deleted.",
      ownerId: session.user.id,
      type: "DATASET_DELETED"
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Dataset deletion failed", error);
    return NextResponse.json(
      { error: "Dataset could not be deleted." },
      { status: 503 }
    );
  }
}
