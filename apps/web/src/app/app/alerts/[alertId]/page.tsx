import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { demoAlertDetail } from "@/lib/demo-product";
import { prisma } from "@dashboard/db";
import { notFound, redirect } from "next/navigation";
import { AlertDetailClient } from "./alert-detail-client";

export default async function AlertDetailPage({
  params
}: {
  params: Promise<{ alertId: string }>;
}) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const { alertId } = await params;

  if (isDemoUser(session.user.id)) {
    const detail = demoAlertDetail(alertId);

    if (!detail) {
      notFound();
    }

    return <AlertDetailClient initialData={detail} />;
  }

  const alert = await prisma.alert.findFirst({
    where: { id: alertId, ownerId: session.user.id },
    include: {
      dataset: { select: { id: true, name: true } },
      events: { orderBy: { createdAt: "desc" }, take: 100 }
    }
  });

  if (!alert) {
    notFound();
  }

  return (
    <AlertDetailClient
      initialData={{
        alert: {
          ...alert,
          createdAt: alert.createdAt.toISOString(),
          lastTriggeredAt: alert.lastTriggeredAt?.toISOString() ?? null,
          updatedAt: alert.updatedAt.toISOString()
        },
        events: alert.events.map((event) => ({
          ...event,
          createdAt: event.createdAt.toISOString()
        }))
      }}
    />
  );
}
