import { auth } from "@/auth";
import {
  deleteDemoAlert,
  demoAlertDetail,
  updateDemoAlert
} from "@/lib/demo-product";
import { isDemoUser } from "@/lib/demo-dashboard";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ alertId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { alertId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const detail = demoAlertDetail(alertId);

    if (!detail) {
      return NextResponse.json({ error: "Alert not found." }, { status: 404 });
    }

    return NextResponse.json(detail);
  }

  const alert = await prisma.alert.findFirst({
    where: { id: alertId, ownerId: session.user.id },
    include: {
      dataset: { select: { id: true, name: true } },
      events: { orderBy: { createdAt: "desc" }, take: 100 }
    }
  });

  if (!alert) {
    return NextResponse.json({ error: "Alert not found." }, { status: 404 });
  }

  return NextResponse.json({ alert, events: alert.events });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ alertId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { alertId } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  if (isDemoUser(session.user.id)) {
    const alert = updateDemoAlert(alertId, body ?? {});

    if (!alert) {
      return NextResponse.json({ error: "Alert not found." }, { status: 404 });
    }

    return NextResponse.json({ alert });
  }

  const existing = await prisma.alert.findFirst({
    where: { id: alertId, ownerId: session.user.id },
    select: { id: true, datasetId: true }
  });

  if (!existing) {
    return NextResponse.json({ error: "Alert not found." }, { status: 404 });
  }

  const alert = await prisma.alert.update({
    where: { id: existing.id },
    data: {
      ...(typeof body?.name === "string" ? { name: body.name.trim() } : {}),
      ...(typeof body?.metric === "string" ? { metric: body.metric.trim() } : {}),
      ...(typeof body?.condition === "string" ? { condition: body.condition as never } : {}),
      ...(typeof body?.threshold === "number" ? { threshold: body.threshold } : {}),
      ...(typeof body?.evaluationWindow === "string"
        ? { evaluationWindow: body.evaluationWindow }
        : {}),
      ...(typeof body?.severity === "string" ? { severity: body.severity as never } : {}),
      ...(typeof body?.enabled === "boolean"
        ? { enabled: body.enabled, status: body.enabled ? "ACTIVE" : "DISABLED" }
        : {})
    },
    include: {
      dataset: { select: { id: true, name: true } }
    }
  });

  await logActivity({
    datasetId: existing.datasetId,
    message: `Alert ${alert.name} updated.`,
    ownerId: session.user.id,
    type: "ALERT_UPDATED"
  });

  return NextResponse.json({ alert });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ alertId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { alertId } = await context.params;

  if (isDemoUser(session.user.id)) {
    if (!deleteDemoAlert(alertId)) {
      return NextResponse.json({ error: "Alert not found." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  }

  const alert = await prisma.alert.findFirst({
    where: { id: alertId, ownerId: session.user.id },
    select: { id: true, datasetId: true, name: true }
  });

  if (!alert) {
    return NextResponse.json({ error: "Alert not found." }, { status: 404 });
  }

  await prisma.alert.delete({ where: { id: alert.id } });
  await logActivity({
    datasetId: alert.datasetId,
    message: `Alert ${alert.name} deleted.`,
    ownerId: session.user.id,
    type: "ALERT_DELETED"
  });

  return NextResponse.json({ deleted: true });
}
