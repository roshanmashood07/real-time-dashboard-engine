import { auth } from "@/auth";
import {
  buildDatasetVisualizations,
  DateRangeValidationError,
  parseDateRange,
  toRecordDateWhere
} from "@/lib/dashboard-data";
import {
  deleteDemoRecords,
  demoDatasetDetails,
  demoDatasetFull,
  isDemoUser
} from "@/lib/demo-dashboard";
import { inferSchema, logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { datasetId } = await context.params;
  let range;

  try {
    range = parseDateRange(request.url);
  } catch (error) {
    if (error instanceof DateRangeValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }

  if (isDemoUser(session.user.id)) {
    const url = new URL(request.url);
    if (url.searchParams.get("include") === "records") {
      const fullDetails = demoDatasetFull(datasetId);

      if (!fullDetails) {
        return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
      }

      const search = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
      const records = fullDetails.records.filter((record) =>
        JSON.stringify(record.payload).toLowerCase().includes(search)
      );

      return NextResponse.json({
        ...fullDetails,
        records,
        schema: inferSchema(records)
      });
    }

    const details = demoDatasetDetails(datasetId, range);

    if (!details) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json(details);
  }

  try {
    const url = new URL(request.url);
    const includeRecords = url.searchParams.get("include") === "records";
    const search = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const page = Math.max(Number(url.searchParams.get("page") ?? "1"), 1);
    const pageSize = Math.min(
      Math.max(Number(url.searchParams.get("pageSize") ?? "25"), 1),
      100
    );
    const dataset = await prisma.dataset.findFirst({
      where: {
        id: datasetId,
        ownerId: session.user.id
      },
      select: {
        id: true,
        name: true,
        description: true,
        sourceType: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { records: true } },
        records: {
          where: toRecordDateWhere(range),
          orderBy: { timestamp: "asc" },
          take: includeRecords ? 1000 : 1000,
          select: {
            id: true,
            createdAt: true,
            timestamp: true,
            payload: true,
            metrics: true,
            dimensions: true
          }
        }
      }
    });

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    const filteredRecords = search
      ? dataset.records.filter((record) =>
          JSON.stringify(record.payload).toLowerCase().includes(search)
        )
      : dataset.records;
    const visualizations = buildDatasetVisualizations(filteredRecords);

    if (includeRecords) {
      const start = (page - 1) * pageSize;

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
        records: filteredRecords.slice(start, start + pageSize),
        pagination: {
          page,
          pageSize,
          total: filteredRecords.length
        },
        schema: inferSchema(filteredRecords)
      });
    }

    return NextResponse.json({
      dataset: {
        id: dataset.id,
        name: dataset.name,
        description: dataset.description
      },
      visualizations
    });
  } catch (error) {
    console.error("Dataset details failed", error);
    return NextResponse.json(
      { error: "Dataset records are temporarily unavailable." },
      { status: 503 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { datasetId } = await context.params;
  let range;

  try {
    range = parseDateRange(request.url);
  } catch (error) {
    if (error instanceof DateRangeValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }

  if (isDemoUser(session.user.id)) {
    const url = new URL(request.url);
    const ids = url.searchParams.get("ids")?.split(",").filter(Boolean);
    const deleted = deleteDemoRecords(datasetId, { ...range, ids });

    if (deleted === null) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    return NextResponse.json({
      deleted
    });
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

    const url = new URL(request.url);
    const ids = url.searchParams.get("ids")?.split(",").filter(Boolean) ?? [];
    const result = await prisma.dataRecord.deleteMany({
      where: {
        datasetId: dataset.id,
        ...(ids.length ? { id: { in: ids } } : toRecordDateWhere(range))
      }
    });

    await logActivity({
      datasetId: dataset.id,
      message: `${result.count} record${result.count === 1 ? "" : "s"} deleted.`,
      metadata: { count: result.count },
      ownerId: session.user.id,
      type: "RECORD_DELETED"
    });

    return NextResponse.json({ deleted: result.count });
  } catch (error) {
    console.error("Dataset record deletion failed", error);
    return NextResponse.json(
      { error: "Records could not be deleted." },
      { status: 503 }
    );
  }
}
