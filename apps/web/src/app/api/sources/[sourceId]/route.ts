import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { deleteDemoSource, updateDemoSource } from "@/lib/demo-product";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

const sourceTypes = new Set(["FILE", "MANUAL", "API"]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ sourceId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sourceId } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  if (isDemoUser(session.user.id)) {
    const source = updateDemoSource(sourceId, body ?? {});

    if (!source) {
      return NextResponse.json({ error: "Source not found." }, { status: 404 });
    }

    return NextResponse.json({ source });
  }

  const existing = await prisma.dataSource.findFirst({
    where: { id: sourceId, ownerId: session.user.id },
    select: { id: true, datasetId: true }
  });

  if (!existing) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  const nextDatasetId =
    typeof body?.datasetId === "string" && body.datasetId ? body.datasetId : undefined;

  if (nextDatasetId) {
    const dataset = await prisma.dataset.findFirst({
      where: { id: nextDatasetId, ownerId: session.user.id },
      select: { id: true }
    });

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }
  }

  const source = await prisma.dataSource.update({
    where: { id: existing.id },
    data: {
      ...(typeof body?.enabled === "boolean" ? { enabled: body.enabled } : {}),
      ...(typeof body?.name === "string" ? { name: body.name.trim() } : {}),
      ...(nextDatasetId ? { datasetId: nextDatasetId } : {}),
      ...(typeof body?.type === "string" && sourceTypes.has(body.type)
        ? {
            status: body.type === "API" ? "NOT_CONFIGURED" : "CONNECTED",
            type: body.type as never
          }
        : {}),
      ...(typeof body?.status === "string" ? { status: body.status as never } : {})
    },
    include: {
      dataset: { select: { id: true, name: true } }
    }
  });

  await logActivity({
    datasetId: existing.datasetId ?? undefined,
    message: `Source ${source.name} updated.`,
    ownerId: session.user.id,
    type: "SOURCE_UPDATED"
  });

  return NextResponse.json({ source });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sourceId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sourceId } = await context.params;

  if (isDemoUser(session.user.id)) {
    if (!deleteDemoSource(sourceId)) {
      return NextResponse.json({ error: "Source not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  }

  const source = await prisma.dataSource.findFirst({
    where: { id: sourceId, ownerId: session.user.id },
    select: { id: true, datasetId: true, name: true }
  });

  if (!source) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  await prisma.dataSource.delete({ where: { id: source.id } });
  await logActivity({
    datasetId: source.datasetId ?? undefined,
    message: `Source ${source.name} deleted.`,
    ownerId: session.user.id,
    type: "SOURCE_DELETED"
  });

  return NextResponse.json({ deleted: true });
}
