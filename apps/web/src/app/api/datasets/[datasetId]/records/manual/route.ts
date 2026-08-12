import { auth } from "@/auth";
import {
  IngestionValidationError,
  parseManualRecord
} from "@/lib/data-ingestion";
import { addDemoRecords, isDemoUser } from "@/lib/demo-dashboard";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";
import { evaluateAlertsForUser, logActivity } from "@/lib/product-data";

export async function POST(
  request: Request,
  context: { params: Promise<{ datasetId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { datasetId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const body = (await request.json().catch(() => null)) as {
      record?: unknown;
    } | null;

    try {
      const record = parseManualRecord(JSON.stringify(body?.record ?? null));

      if (!addDemoRecords(datasetId, [record])) {
        return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
      }

      return NextResponse.json(
        {
          record: {
            id: `demo-record-${Date.now().toString(36)}`,
            timestamp: record.timestamp,
            payload: record.payload,
            metrics: record.metrics,
            dimensions: record.dimensions,
            createdAt: new Date()
          }
        },
        { status: 201 }
      );
    } catch (error) {
      if (error instanceof IngestionValidationError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      throw error;
    }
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

    const body = (await request.json().catch(() => null)) as {
      record?: unknown;
    } | null;

    const record = parseManualRecord(JSON.stringify(body?.record ?? null));

    const dataRecord = await prisma.dataRecord.create({
      data: {
        datasetId: dataset.id,
        timestamp: record.timestamp,
        payload: record.payload,
        ...(record.metrics ? { metrics: record.metrics } : {}),
        ...(record.dimensions ? { dimensions: record.dimensions } : {})
      },
      select: {
        id: true,
        timestamp: true,
        payload: true,
        metrics: true,
        dimensions: true,
        createdAt: true
      }
    });

    await logActivity({
      datasetId: dataset.id,
      message: "Manual record added.",
      ownerId: session.user.id,
      type: "RECORD_CREATED"
    });
    await evaluateAlertsForUser(session.user.id, dataset.id);

    return NextResponse.json({ record: dataRecord }, { status: 201 });
  } catch (error) {
    if (error instanceof IngestionValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("Manual record save failed", error);
    return NextResponse.json(
      { error: "Manual record could not be saved." },
      { status: 503 }
    );
  }
}
