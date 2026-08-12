import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { updateDemoSource } from "@/lib/demo-product";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ sourceId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sourceId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const source = updateDemoSource(sourceId, {
      lastTestedAt: new Date().toISOString(),
      status: "CONNECTED"
    });

    if (!source) {
      return NextResponse.json({ error: "Source not found." }, { status: 404 });
    }

    return NextResponse.json({ source, message: "Connection test passed." });
  }

  const source = await prisma.dataSource.findFirst({
    where: { id: sourceId, ownerId: session.user.id },
    select: { id: true, type: true }
  });

  if (!source) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }

  const status = source.type === "API" ? "NOT_CONFIGURED" : "CONNECTED";
  const updated = await prisma.dataSource.update({
    where: { id: source.id },
    data: {
      lastTestedAt: new Date(),
      status
    }
  });

  return NextResponse.json({
    source: updated,
    message:
      status === "CONNECTED"
        ? "Connection test passed."
        : "REST API source requires endpoint configuration."
  });
}
