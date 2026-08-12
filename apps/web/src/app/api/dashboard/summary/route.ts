import { auth } from "@/auth";
import {
  DateRangeValidationError,
  parseDateRange,
  toRecordDateWhere
} from "@/lib/dashboard-data";
import { demoSummary, isDemoUser } from "@/lib/demo-dashboard";
import { prisma } from "@dashboard/db";
import { NextResponse } from "next/server";
import { evaluateAlertsForUser } from "@/lib/product-data";

export async function GET(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestUrl = new URL(request.url);
  let range;

  try {
    range = parseDateRange(request.url);
  } catch (error) {
    if (error instanceof DateRangeValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }

  const search = requestUrl.searchParams.get("q")?.trim() ?? "";

  if (isDemoUser(session.user.id)) {
    return NextResponse.json(demoSummary({ ...range, search }));
  }

  try {
    await evaluateAlertsForUser(session.user.id);

    const datasets = await prisma.dataset.findMany({
      where: {
        ownerId: session.user.id,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } }
              ]
            }
          : {})
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        sourceType: true,
        createdAt: true,
        _count: {
          select: {
            records: {
              where: toRecordDateWhere(range)
            }
          }
        }
      }
    });
    const hasDateFilter = Boolean(range.from || range.to);
    const filteredDatasets = hasDateFilter
      ? datasets.filter((dataset) => dataset._count.records > 0)
      : datasets;

    const totalRecords = filteredDatasets.reduce(
      (total, dataset) => total + dataset._count.records,
      0
    );

    return NextResponse.json({
      kpis: {
        activeDatasets: filteredDatasets.length,
        totalRecords
      },
      datasets: filteredDatasets
    });
  } catch (error) {
    console.error("Dashboard summary failed", error);
    return NextResponse.json(
      { error: "Dashboard data is temporarily unavailable." },
      { status: 503 }
    );
  }
}
