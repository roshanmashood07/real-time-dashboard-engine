import { auth } from "@/auth";
import {
  IngestionValidationError,
  parseCsvRecords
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
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "CSV file is required." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "File must use a .csv extension." },
        { status: 400 }
      );
    }

    try {
      const records = parseCsvRecords(await file.text());

      if (!addDemoRecords(datasetId, records)) {
        return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
      }

      return NextResponse.json({ inserted: records.length }, { status: 201 });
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

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "CSV file is required." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "File must use a .csv extension." },
        { status: 400 }
      );
    }

    const records = parseCsvRecords(await file.text());

    await prisma.dataRecord.createMany({
      data: records.map((record) => ({
        datasetId: dataset.id,
        timestamp: record.timestamp,
        payload: record.payload,
        ...(record.metrics ? { metrics: record.metrics } : {}),
        ...(record.dimensions ? { dimensions: record.dimensions } : {})
      }))
    });

    await logActivity({
      datasetId: dataset.id,
      message: `${records.length} CSV row${records.length === 1 ? "" : "s"} imported.`,
      metadata: { count: records.length },
      ownerId: session.user.id,
      type: "CSV_IMPORTED"
    });
    await evaluateAlertsForUser(session.user.id, dataset.id);

    return NextResponse.json(
      {
        inserted: records.length
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof IngestionValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("CSV upload failed", error);
    return NextResponse.json(
      { error: "CSV upload could not be completed." },
      { status: 503 }
    );
  }
}
