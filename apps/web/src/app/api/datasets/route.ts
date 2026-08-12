import { auth } from "@/auth";
import {
  createDemoDataset,
  demoDatasetList,
  isDemoUser
} from "@/lib/demo-dashboard";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDemoUser(session.user.id)) {
    return NextResponse.json({ datasets: demoDatasetList() });
  }

  try {
    const datasets = await prisma.dataset.findMany({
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
    });

    return NextResponse.json({ datasets });
  } catch (error) {
    console.error("Dataset list failed", error);
    return NextResponse.json(
      { error: "Datasets are temporarily unavailable." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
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

  if (description && description.length > 1000) {
    return badRequest("Dataset description must be 1000 characters or fewer.");
  }

  if (isDemoUser(session.user.id)) {
    const dataset = createDemoDataset({ description, name });

    return NextResponse.json({ dataset }, { status: 201 });
  }

  try {
    const dataset = await prisma.dataset.create({
      data: {
        name,
        description,
        sourceType: "MANUAL",
        ownerId: session.user.id
      },
      select: {
        id: true,
        name: true,
        description: true,
        sourceType: true,
        createdAt: true
      }
    });

    await logActivity({
      datasetId: dataset.id,
      message: `Dataset ${dataset.name} created.`,
      ownerId: session.user.id,
      type: "DATASET_CREATED"
    });

    return NextResponse.json({ dataset }, { status: 201 });
  } catch (error) {
    console.error("Dataset creation failed", error);
    return NextResponse.json(
      { error: "Dataset could not be created." },
      { status: 503 }
    );
  }
}
