import { auth } from "@/auth";
import { EmptyState } from "@/components/ui-kit";
import { demoDatasetList, isDemoUser } from "@/lib/demo-dashboard";
import { prisma } from "@dashboard/db";
import { Activity, Database, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en").format(value);
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(value));
}

export default async function DatasetsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const datasets = isDemoUser(session.user.id)
    ? demoDatasetList()
    : await prisma.dataset.findMany({
        where: { ownerId: session.user.id },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          name: true,
          description: true,
          sourceType: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { records: true } }
        }
      });

  return (
    <div className="space-y-6">
      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Datasets / Directory
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Datasets</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            Browse every dataset, inspect record ownership, and open a dedicated
            data workspace.
          </p>
        </div>
        <Link className="btn btn-primary focus-ring" href="/app/data">
          <Plus className="size-4" />
          Create dataset
        </Link>
      </section>

      {datasets.length === 0 ? (
        <EmptyState
          action={
            <Link className="btn btn-primary focus-ring" href="/app/data">
              Add your first dataset
            </Link>
          }
          description="Create a dataset, import CSV records, or add a manual event."
          icon={<Database className="size-5" />}
          title="No datasets yet"
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {datasets.map((dataset) => (
            <Link
              className="surface-panel animate-rise block p-5 transition hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
              href={`/app/data/${dataset.id}`}
              key={dataset.id}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
                  <Database className="size-5" />
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--success)_24%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--success)]">
                  <span className="size-2 rounded-full bg-[var(--success)]" />
                  Live
                </span>
              </div>
              <h2 className="mt-5 truncate text-lg font-semibold">{dataset.name}</h2>
              <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-[var(--text-secondary)]">
                {dataset.description || "No description yet."}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="thin-panel p-3">
                  <p className="text-[var(--text-muted)]">Records</p>
                  <p className="mt-1 font-semibold">
                    {formatNumber(dataset._count.records)}
                  </p>
                </div>
                <div className="thin-panel p-3">
                  <p className="text-[var(--text-muted)]">Source</p>
                  <p className="mt-1 font-semibold">{dataset.sourceType}</p>
                </div>
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Activity className="size-3.5" />
                Updated {formatDate("updatedAt" in dataset ? dataset.updatedAt : dataset.createdAt)}
              </p>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
