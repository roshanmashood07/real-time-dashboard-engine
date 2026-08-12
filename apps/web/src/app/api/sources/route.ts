import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { createDemoSource, demoSourceList } from "@/lib/demo-product";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

const sourceTypes = new Set(["FILE", "MANUAL", "API"]);

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDemoUser(session.user.id)) {
    return NextResponse.json({ sources: demoSourceList() });
  }

  const sources = await prisma.dataSource.findMany({
    where: { ownerId: session.user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      dataset: { select: { id: true, name: true } }
    }
  });

  return NextResponse.json({ sources });
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    datasetId?: unknown;
    enabled?: unknown;
    name?: unknown;
    type?: unknown;
  } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const type =
    typeof body?.type === "string" && sourceTypes.has(body.type) ? body.type : "";
  const datasetId =
    typeof body?.datasetId === "string" && body.datasetId ? body.datasetId : null;
  const enabled = typeof body?.enabled === "boolean" ? body.enabled : true;

  if (!name || !type) {
    return badRequest("Source name and type are required.");
  }

  if (isDemoUser(session.user.id)) {
    const source = createDemoSource({
      config: type === "API" ? { url: "" } : null,
      datasetId,
      enabled,
      name,
      type
    });

    return NextResponse.json({ source }, { status: 201 });
  }

  if (datasetId) {
    const dataset = await prisma.dataset.findFirst({
      where: { id: datasetId, ownerId: session.user.id },
      select: { id: true }
    });

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }
  }

  const source = await prisma.dataSource.create({
    data: {
      config: type === "API" ? { url: "" } : undefined,
      datasetId,
      enabled,
      name,
      ownerId: session.user.id,
      status: type === "API" ? "NOT_CONFIGURED" : "CONNECTED",
      type: type as never
    },
    include: {
      dataset: { select: { id: true, name: true } }
    }
  });

  await logActivity({
    datasetId: datasetId ?? undefined,
    message: `Source ${source.name} created.`,
    ownerId: session.user.id,
    type: "SOURCE_CREATED"
  });

  return NextResponse.json({ source }, { status: 201 });
}
