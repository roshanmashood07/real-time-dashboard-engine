import { auth } from "@/auth";
import { isDemoUser } from "@/lib/demo-dashboard";
import { demoSettings, updateDemoSettings } from "@/lib/demo-product";
import { logActivity } from "@/lib/product-data";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";

function normalizeInt(value: unknown, fallback: number, min: number, max: number) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(Math.max(Math.round(number), min), max);
}

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (isDemoUser(session.user.id)) {
    return NextResponse.json({
      preferences: demoSettings(),
      user: session.user
    });
  }

  const preferences = await prisma.userPreference.upsert({
    where: { userId: session.user.id },
    update: {},
    create: { userId: session.user.id }
  });

  return NextResponse.json({
    preferences,
    user: session.user
  });
}

export async function PATCH(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const updates = {
    alertNotifications:
      typeof body?.alertNotifications === "boolean" ? body.alertNotifications : undefined,
    compactTables: typeof body?.compactTables === "boolean" ? body.compactTables : undefined,
    defaultDashboard:
      typeof body?.defaultDashboard === "string" ? body.defaultDashboard : undefined,
    defaultDateRange:
      typeof body?.defaultDateRange === "string" ? body.defaultDateRange : undefined,
    emailNotifications:
      typeof body?.emailNotifications === "boolean" ? body.emailNotifications : undefined,
    refreshIntervalSec:
      body?.refreshIntervalSec === undefined
        ? undefined
        : normalizeInt(body.refreshIntervalSec, 30, 10, 300),
    theme: body?.theme === "dark" || body?.theme === "light" ? body.theme : undefined
  };
  const data = Object.fromEntries(
    Object.entries(updates).filter(([, value]) => value !== undefined)
  );

  if (isDemoUser(session.user.id)) {
    return NextResponse.json({
      preferences: updateDemoSettings(data)
    });
  }

  const preferences = await prisma.userPreference.upsert({
    where: { userId: session.user.id },
    update: data,
    create: {
      userId: session.user.id,
      ...data
    }
  });

  await logActivity({
    message: "Settings updated.",
    ownerId: session.user.id,
    type: "SETTINGS_UPDATED"
  });

  return NextResponse.json({ preferences });
}
