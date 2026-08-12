import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { addDemoAlertEvent, updateDemoAlert } from "@/lib/demo-product";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ alertId: string }> }
) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { alertId } = await context.params;

  if (isDemoUser(session.user.id)) {
    const alert = updateDemoAlert(alertId, { status: "ACKNOWLEDGED" });

    if (!alert) {
      return NextResponse.json({ error: "Alert not found." }, { status: 404 });
    }

    addDemoAlertEvent(alertId, "ACKNOWLEDGED", `${alert.name} acknowledged.`);
    return NextResponse.json({ alert });
  }

  const alert = await prisma.alert.findFirst({
    where: { id: alertId, ownerId: session.user.id }
  });

  if (!alert) {
    return NextResponse.json({ error: "Alert not found." }, { status: 404 });
  }

  const updated = await prisma.alert.update({
    where: { id: alert.id },
    data: { status: "ACKNOWLEDGED" }
  });

  await prisma.alertEvent.create({
    data: {
      alertId: alert.id,
      message: `${alert.name} acknowledged.`,
      ownerId: session.user.id,
      status: "ACKNOWLEDGED",
      value: alert.currentValue
    }
  });
  await logActivity({
    datasetId: alert.datasetId,
    message: `${alert.name} acknowledged.`,
    ownerId: session.user.id,
    type: "ALERT_ACKNOWLEDGED"
  });

  return NextResponse.json({ alert: updated });
}
