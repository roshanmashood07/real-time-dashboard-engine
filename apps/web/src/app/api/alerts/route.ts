import { auth } from "@/auth";
import { demoDatasetList, isDemoUser } from "@/lib/demo-dashboard";
import { createDemoAlert, demoAlertList } from "@/lib/demo-product";
import { evaluateAlertsForUser, logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

const conditions = new Set([
  "GREATER_THAN",
  "GREATER_THAN_OR_EQUAL",
  "LESS_THAN",
  "LESS_THAN_OR_EQUAL",
  "EQUAL",
  "NOT_EQUAL"
]);
const severities = new Set(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDemoUser(session.user.id)) {
    return NextResponse.json(demoAlertList());
  }

  await evaluateAlertsForUser(session.user.id).catch((error) => {
    console.error("Alert evaluation failed", error);
  });

  const [alerts, events] = await Promise.all([
    prisma.alert.findMany({
      where: { ownerId: session.user.id },
      orderBy: { updatedAt: "desc" },
      include: {
        dataset: { select: { id: true, name: true } },
        _count: { select: { events: true } }
      }
    }),
    prisma.alertEvent.findMany({
      where: { ownerId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        alert: { select: { id: true, name: true } }
      }
    })
  ]);

  return NextResponse.json({ alerts, events });
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    condition?: unknown;
    datasetId?: unknown;
    evaluationWindow?: unknown;
    metric?: unknown;
    name?: unknown;
    severity?: unknown;
    threshold?: unknown;
  } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const metric = typeof body?.metric === "string" ? body.metric.trim() : "";
  const datasetId = typeof body?.datasetId === "string" ? body.datasetId : "";
  const condition =
    typeof body?.condition === "string" && conditions.has(body.condition)
      ? body.condition
      : "";
  const severity =
    typeof body?.severity === "string" && severities.has(body.severity)
      ? body.severity
      : "MEDIUM";
  const threshold = Number(body?.threshold);
  const evaluationWindow =
    typeof body?.evaluationWindow === "string" && body.evaluationWindow.trim()
      ? body.evaluationWindow.trim()
      : "5m";

  if (!name || !metric || !datasetId || !condition || !Number.isFinite(threshold)) {
    return badRequest("Alert name, dataset, metric, condition, and threshold are required.");
  }

  if (isDemoUser(session.user.id)) {
    const dataset = demoDatasetList().find((candidate) => candidate.id === datasetId);

    if (!dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    const alert = createDemoAlert({
      condition,
      datasetId,
      datasetName: dataset.name,
      enabled: true,
      evaluationWindow,
      metric,
      name,
      severity,
      threshold
    });

    return NextResponse.json({ alert }, { status: 201 });
  }

  const dataset = await prisma.dataset.findFirst({
    where: { id: datasetId, ownerId: session.user.id },
    select: { id: true, name: true }
  });

  if (!dataset) {
    return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
  }

  const alert = await prisma.alert.create({
    data: {
      condition: condition as never,
      datasetId: dataset.id,
      evaluationWindow,
      metric,
      name,
      ownerId: session.user.id,
      severity: severity as never,
      threshold
    },
    include: {
      dataset: { select: { id: true, name: true } }
    }
  });

  await logActivity({
    datasetId: dataset.id,
    message: `Alert ${alert.name} created.`,
    ownerId: session.user.id,
    type: "ALERT_CREATED"
  });
  await evaluateAlertsForUser(session.user.id, dataset.id);

  return NextResponse.json({ alert }, { status: 201 });
}
