"use client";

import { EmptyState, ErrorState, Modal, Skeleton, Toast, type ToastNotice } from "@/components/ui-kit";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Database,
  Gauge,
  Plus,
  RefreshCw,
  Search,
  Server,
  Sparkles,
  Trash2,
  Zap
} from "lucide-react";

type DatasetSummary = {
  id: string;
  name: string;
  description: string | null;
  sourceType: string;
  createdAt: string;
  _count: {
    records: number;
  };
};

type DashboardSummary = {
  kpis: {
    activeDatasets: number;
    totalRecords: number;
  };
  datasets: DatasetSummary[];
};

type DatasetVisualizations = {
  dataset: {
    id: string;
    name: string;
    description: string | null;
  };
  visualizations: {
    line: Array<{ date: string; value: number; records: number }>;
    bars: Array<{ name: string; value: number }>;
    pie: Array<{ name: string; value: number }>;
    dimensionKey: string | null;
    totalRecords: number;
  };
};

type ConfirmState =
  | { action: "dataset"; title: string; description: string }
  | { action: "records"; title: string; description: string }
  | null;

const POLL_INTERVAL_MS = 30_000;
const chartColors = [
  "var(--chart-a)",
  "var(--chart-b)",
  "var(--chart-c)",
  "var(--chart-d)",
  "var(--chart-e)"
];

function toInputDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function initialFromDate() {
  const date = new Date();
  date.setDate(date.getDate() - 30);
  return toInputDate(date);
}

function buildQuery(from: string, to: string, search: string) {
  const params = new URLSearchParams();

  if (from) {
    params.set("from", from);
  }

  if (to) {
    params.set("to", to);
  }

  if (search.trim()) {
    params.set("q", search.trim());
  }

  return params.toString();
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(value);
}

function useCountUp(value: number, duration = 650) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const difference = value - start;

    if (difference === 0) {
      return;
    }

    let frame = 0;
    const totalFrames = Math.max(1, Math.round(duration / 16));
    const frameId = window.setInterval(() => {
      frame += 1;
      const progress = Math.min(frame / totalFrames, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + difference * eased));

      if (progress === 1) {
        window.clearInterval(frameId);
      }
    }, 16);

    return () => window.clearInterval(frameId);
  }, [display, duration, value]);

  return display;
}

function getGreeting(userName: string) {
  const hour = new Date().getHours();
  const name = userName.split(" ")[0] || "Demo";

  if (hour < 12) {
    return `Good morning, ${name}`;
  }

  if (hour < 18) {
    return `Good afternoon, ${name}`;
  }

  return `Good evening, ${name}`;
}

function relativeUpdated(date: Date | null) {
  if (!date) {
    return "Waiting for first sync";
  }

  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));

  if (seconds < 5) {
    return "Updated just now";
  }

  if (seconds < 60) {
    return `Updated ${seconds}s ago`;
  }

  return `Updated ${Math.floor(seconds / 60)}m ago`;
}

function setPreset(days: number, onFrom: (value: string) => void, onTo: (value: string) => void) {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - days);
  onFrom(toInputDate(from));
  onTo(toInputDate(to));
}

function Sparkline({ data }: { data: number[] }) {
  const normalized = data.length > 1 ? data : [0, data[0] ?? 0];
  const max = Math.max(...normalized, 1);
  const min = Math.min(...normalized, 0);
  const range = Math.max(max - min, 1);
  const points = normalized
    .map((value, index) => {
      const x = (index / Math.max(normalized.length - 1, 1)) * 90 + 5;
      const y = 32 - ((value - min) / range) * 24 + 4;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg aria-hidden="true" className="h-10 w-28" viewBox="0 0 100 44">
      <polyline
        fill="none"
        points={points}
        stroke="var(--accent)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3"
      />
    </svg>
  );
}

function MetricCard({
  comparison,
  icon,
  label,
  loading,
  sparkline,
  trend,
  value
}: {
  comparison: string;
  icon: ReactNode;
  label: string;
  loading: boolean;
  sparkline: number[];
  trend: string;
  value: number | string;
}) {
  const countedValue = useCountUp(typeof value === "number" ? value : 0);
  const displayValue = typeof value === "number" ? countedValue : value;

  return (
    <article className="surface-panel animate-rise overflow-hidden p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="grid size-10 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
          {icon}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--success)_24%,transparent)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)] px-2 py-1 text-xs font-semibold text-[var(--success)]">
          <ArrowUpRight className="size-3" />
          {trend}
        </span>
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
        {label}
      </p>
      {loading ? (
        <Skeleton className="mt-4 h-9 w-32" />
      ) : (
        <p className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">
          {typeof displayValue === "number" ? formatNumber(displayValue) : displayValue}
        </p>
      )}
      <div className="mt-5 flex items-end justify-between gap-4">
        <p className="text-sm text-[var(--text-secondary)]">{comparison}</p>
        <Sparkline data={sparkline} />
      </div>
    </article>
  );
}

function ChartSkeleton() {
  return (
    <div className="h-[320px] space-y-4 p-4">
      <Skeleton className="h-6 w-2/5" />
      <Skeleton className="h-48 w-full" />
      <div className="grid grid-cols-4 gap-3">
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
        <Skeleton className="h-4" />
      </div>
    </div>
  );
}

function MeasuredChart({
  children,
  height = 320
}: {
  children: (size: { height: number; width: number }) => ReactNode;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = containerRef.current;

    if (!element) {
      return;
    }

    function updateWidth() {
      setWidth(Math.max(0, Math.floor(element?.getBoundingClientRect().width ?? 0)));
    }

    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} style={{ height, minHeight: height, minWidth: 1 }}>
      {width > 0 ? children({ height, width }) : <ChartSkeleton />}
    </div>
  );
}

function ChartTooltip({
  label,
  payload
}: {
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number | string;
    payload?: { records?: number };
  }>;
}) {
  if (!payload?.length) {
    return null;
  }

  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-3 text-xs shadow-[var(--shadow-soft)]">
      {label ? <p className="font-semibold text-[var(--text-primary)]">{label}</p> : null}
      {payload.map((item) => (
        <p className="mt-1 text-[var(--text-secondary)]" key={`${item.name}-${item.value}`}>
          {item.name ?? "Value"}:{" "}
          <span className="font-semibold text-[var(--text-primary)]">
            {typeof item.value === "number" ? formatNumber(item.value) : item.value}
          </span>
        </p>
      ))}
      {payload[0]?.payload?.records ? (
        <p className="mt-1 text-[var(--text-muted)]">
          Records: {formatNumber(payload[0].payload.records)}
        </p>
      ) : null}
    </div>
  );
}

function DatasetCard({
  dataset,
  selected,
  onSelect
}: {
  dataset: DatasetSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`focus-ring group w-full rounded-[var(--radius-sm)] border p-4 text-left transition ${
        selected
          ? "border-[color-mix(in_srgb,var(--accent)_42%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
          : "border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_72%,transparent)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-raised)]"
      }`}
      onClick={onSelect}
      type="button"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]">
          <Database className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
            {dataset.name}
          </span>
          <span className="mt-1 line-clamp-2 block text-xs leading-5 text-[var(--text-secondary)]">
            {dataset.description || "Realtime data source"}
          </span>
        </span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <span>{formatNumber(dataset._count.records)} records</span>
        <span className="inline-flex items-center gap-1 text-[var(--success)]">
          <span className="pulse-live size-2 rounded-full bg-[var(--success)]" />
          Live
        </span>
      </div>
      <p className="mt-2 text-xs text-[var(--text-muted)]">Updated moments ago</p>
    </button>
  );
}

export function DashboardClient({ userName }: { userName: string }) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [details, setDetails] = useState<DatasetVisualizations | null>(null);
  const [from, setFrom] = useState(initialFromDate);
  const [to, setTo] = useState(toInputDate(new Date()));
  const [search, setSearch] = useState("");
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);
  const [isSummaryRefreshing, setIsSummaryRefreshing] = useState(false);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [isDetailsRefreshing, setIsDetailsRefreshing] = useState(false);
  const [isDeletingDataset, setIsDeletingDataset] = useState(false);
  const [isDeletingRecords, setIsDeletingRecords] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const query = useMemo(() => buildQuery(from, to, search), [from, search, to]);
  const recordsQuery = useMemo(() => buildQuery(from, to, ""), [from, to]);

  const loadSummary = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      if (background) {
        setIsSummaryRefreshing(true);
      } else {
        setIsSummaryLoading(true);
      }

      setSummaryError(null);

      try {
        const response = await fetch(`/api/dashboard/summary?${query}`, {
          cache: "no-store"
        });
        const result = (await response.json()) as
          | DashboardSummary
          | { error?: string };

        if (!response.ok) {
          throw new Error(
            "error" in result
              ? result.error ?? "Dashboard failed to load."
              : "Dashboard failed to load."
          );
        }

        const nextSummary = result as DashboardSummary;
        setSummary(nextSummary);
        setSelectedDatasetId((current) => {
          if (nextSummary.datasets.some((dataset) => dataset.id === current)) {
            return current;
          }

          return nextSummary.datasets[0]?.id ?? "";
        });
        setLastUpdatedAt(new Date());
      } catch (error) {
        setSummaryError(
          error instanceof Error ? error.message : "Dashboard failed to load."
        );
      } finally {
        setIsSummaryLoading(false);
        setIsSummaryRefreshing(false);
      }
    },
    [query]
  );

  const loadDetails = useCallback(
    async (
      datasetId: string,
      { background = false }: { background?: boolean } = {}
    ) => {
      if (!datasetId) {
        setDetails(null);
        return;
      }

      if (background) {
        setIsDetailsRefreshing(true);
      } else {
        setIsDetailsLoading(true);
      }

      setDetailsError(null);

      try {
        const response = await fetch(`/api/datasets/${datasetId}/records?${recordsQuery}`, {
          cache: "no-store"
        });
        const result = (await response.json()) as
          | DatasetVisualizations
          | { error?: string };

        if (!response.ok) {
          throw new Error(
            "error" in result
              ? result.error ?? "Dataset failed to load."
              : "Dataset failed to load."
          );
        }

        setDetails(result as DatasetVisualizations);
        setLastUpdatedAt(new Date());
      } catch (error) {
        setDetailsError(
          error instanceof Error ? error.message : "Dataset failed to load."
        );
      } finally {
        setIsDetailsLoading(false);
        setIsDetailsRefreshing(false);
      }
    },
    [recordsQuery]
  );

  const refreshDashboard = useCallback(
    async ({ background = false }: { background?: boolean } = {}) => {
      await loadSummary({ background });

      if (selectedDatasetId) {
        await loadDetails(selectedDatasetId, { background });
      }
    },
    [loadDetails, loadSummary, selectedDatasetId]
  );

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void refreshDashboard({ background: true });
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [refreshDashboard]);

  useEffect(() => {
    void loadDetails(selectedDatasetId);
  }, [loadDetails, selectedDatasetId]);

  const datasets = summary?.datasets ?? [];
  const activeDataset = datasets.find((dataset) => dataset.id === selectedDatasetId);
  const visualizations = details?.visualizations;
  const isRefreshing = isSummaryRefreshing || isDetailsRefreshing;
  const lineValues = visualizations?.line.map((point) => point.value) ?? [4, 7, 5, 11, 9];

  async function deleteDataset() {
    if (!activeDataset) {
      return;
    }

    setIsDeletingDataset(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/datasets/${activeDataset.id}`, {
        method: "DELETE"
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(result.error ?? "Dataset could not be deleted.");
      }

      setDetails(null);
      setSelectedDatasetId("");
      setNotice({ type: "success", message: "Dataset deleted." });
      await loadSummary();
    } catch (error) {
      setNotice({
        type: "error",
        message:
          error instanceof Error ? error.message : "Dataset could not be deleted."
      });
    } finally {
      setIsDeletingDataset(false);
      setConfirm(null);
    }
  }

  async function deleteRecords() {
    if (!activeDataset) {
      return;
    }

    setIsDeletingRecords(true);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/datasets/${activeDataset.id}/records?${recordsQuery}`,
        { method: "DELETE" }
      );
      const result = (await response.json()) as {
        deleted?: number;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(result.error ?? "Records could not be deleted.");
      }

      setNotice({
        type: "success",
        message: `${result.deleted ?? 0} record${
          result.deleted === 1 ? "" : "s"
        } deleted.`
      });
      await refreshDashboard();
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Records could not be deleted."
      });
    } finally {
      setIsDeletingRecords(false);
      setConfirm(null);
    }
  }

  function confirmDeleteDataset() {
    if (!activeDataset) {
      return;
    }

    setConfirm({
      action: "dataset",
      title: `Delete ${activeDataset.name}?`,
      description: "This removes the dataset and all records connected to it."
    });
  }

  function confirmDeleteRecords() {
    if (!activeDataset) {
      return;
    }

    setConfirm({
      action: "records",
      title: `Delete records from ${activeDataset.name}?`,
      description: "Only records inside the selected date range will be removed."
    });
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Dashboard / Overview
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
            {getGreeting(userName)}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            Here&apos;s what&apos;s happening across your datasets.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_72%,transparent)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">
            <span className="pulse-live size-2 rounded-full bg-[var(--success)]" />
            <span className="font-semibold text-[var(--success)]">Live</span>
            <span>{relativeUpdated(lastUpdatedAt)}</span>
            {isRefreshing ? <span>Syncing</span> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="thin-panel flex flex-wrap items-center gap-2 p-1">
            {[1, 7, 30, 90].map((days) => (
              <button
                className="btn btn-ghost focus-ring min-h-8 px-3 text-xs"
                key={days}
                onClick={() => setPreset(days, setFrom, setTo)}
                type="button"
              >
                {days === 1 ? "24H" : `${days}D`}
              </button>
            ))}
          </div>
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            From
            <input
              className="premium-input mt-1 h-10 px-3 text-sm"
              onChange={(event) => setFrom(event.target.value)}
              type="date"
              value={from}
            />
          </label>
          <label className="text-xs font-semibold text-[var(--text-secondary)]">
            To
            <input
              className="premium-input mt-1 h-10 px-3 text-sm"
              onChange={(event) => setTo(event.target.value)}
              type="date"
              value={to}
            />
          </label>
          <button
            className="btn btn-secondary focus-ring"
            onClick={() => void refreshDashboard()}
            type="button"
          >
            <RefreshCw className={`size-4 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link className="btn btn-primary focus-ring" href="/app/data">
            <Plus className="size-4" />
            Add data
          </Link>
        </div>
      </section>

      {summaryError ? <ErrorState message={summaryError} onRetry={() => void loadSummary()} /> : null}
      {detailsError ? (
        <ErrorState message={detailsError} onRetry={() => void loadDetails(selectedDatasetId)} />
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <MetricCard
          comparison="vs previous period"
          icon={<Database className="size-5" />}
          label="Total records"
          loading={isSummaryLoading}
          sparkline={lineValues}
          trend="+12.4%"
          value={summary?.kpis.totalRecords ?? 0}
        />
        <MetricCard
          comparison="+2 this month"
          icon={<Activity className="size-5" />}
          label="Active datasets"
          loading={isSummaryLoading}
          sparkline={datasets.map((dataset) => dataset._count.records)}
          trend="+8.2%"
          value={summary?.kpis.activeDatasets ?? 0}
        />
        <MetricCard
          comparison="selected date window"
          icon={<Zap className="size-5" />}
          label="Data ingestion"
          loading={isDetailsLoading}
          sparkline={lineValues}
          trend="+6.7%"
          value={`${formatNumber(visualizations?.totalRecords ?? activeDataset?._count.records ?? 0)}/period`}
        />
        <MetricCard
          comparison="Operational"
          icon={<Gauge className="size-5" />}
          label="System health"
          loading={false}
          sparkline={[96, 98, 98, 99, 99, 100]}
          trend="+0.3%"
          value="99.8%"
        />
      </section>

      <section className="grid min-w-0 gap-5 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className="surface-panel min-w-0 p-4" id="datasets">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Dataset explorer
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Search and switch live sources.
              </p>
            </div>
            {isSummaryRefreshing ? (
              <RefreshCw className="size-4 animate-spin text-[var(--accent)]" />
            ) : null}
          </div>
          <label className="mt-4 block">
            <span className="sr-only">Search datasets</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                className="premium-input h-11 pl-9 pr-3 text-sm"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or description"
                type="search"
                value={search}
              />
            </span>
          </label>

          <div className="mt-4 max-h-[33rem] space-y-3 overflow-y-auto pr-1">
            {isSummaryLoading ? (
              <>
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
              </>
            ) : null}

            {!isSummaryLoading && datasets.length === 0 ? (
              <EmptyState
                action={
                  <Link className="btn btn-primary focus-ring" href="/app/data">
                    Add your first dataset
                  </Link>
                }
                description="Import a CSV or add a manual record to start charting."
                icon={<Database className="size-5" />}
                title="No datasets yet"
              />
            ) : null}

            {datasets.map((dataset) => (
              <DatasetCard
                dataset={dataset}
                key={dataset.id}
                onSelect={() => setSelectedDatasetId(dataset.id)}
                selected={dataset.id === selectedDatasetId}
              />
            ))}
          </div>
        </aside>

        <section className="min-w-0 space-y-5" id="analytics">
          <article className="surface-panel min-w-0 overflow-hidden p-5">
            <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Data activity
                </p>
                <h2 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
                  {details?.dataset.name ?? activeDataset?.name ?? "Dataset trend"}
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Daily metric totals with record volume context.
                </p>
              </div>
              {activeDataset ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    className="btn btn-danger focus-ring"
                    disabled={isDeletingRecords || isDetailsLoading}
                    onClick={confirmDeleteRecords}
                    type="button"
                  >
                    <Trash2 className="size-4" />
                    {isDeletingRecords ? "Deleting..." : "Delete records"}
                  </button>
                  <button
                    className="btn btn-danger focus-ring"
                    disabled={isDeletingDataset}
                    onClick={confirmDeleteDataset}
                    type="button"
                  >
                    <Trash2 className="size-4" />
                    {isDeletingDataset ? "Deleting..." : "Delete dataset"}
                  </button>
                </div>
              ) : null}
            </div>
            {isDetailsLoading ? (
              <ChartSkeleton />
            ) : (visualizations?.line.length ?? 0) === 0 ? (
              <EmptyState
                description="Try widening the date range or adding records to this dataset."
                icon={<CalendarDays className="size-5" />}
                title="No records in range"
              />
            ) : (
              <MeasuredChart height={360}>
                {({ height, width }) => (
                  <AreaChart data={visualizations?.line ?? []} height={height} width={width}>
                    <defs>
                      <linearGradient id="activityGradient" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.34} />
                        <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                    <XAxis
                      axisLine={false}
                      dataKey="date"
                      fontSize={12}
                      stroke="var(--text-muted)"
                      tickLine={false}
                    />
                    <YAxis
                      axisLine={false}
                      fontSize={12}
                      stroke="var(--text-muted)"
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--border-strong)" }} />
                    <Area
                      animationDuration={520}
                      dataKey="value"
                      fill="url(#activityGradient)"
                      name="Records"
                      stroke="var(--accent)"
                      strokeWidth={3}
                      type="monotone"
                    />
                  </AreaChart>
                )}
              </MeasuredChart>
            )}
          </article>

          <div className="grid min-w-0 gap-5 xl:grid-cols-2">
            <article className="surface-panel min-w-0 p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Metric totals
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Top numeric fields across the selected range.
              </p>
              <div className="mt-4">
                {isDetailsLoading ? (
                  <ChartSkeleton />
                ) : (visualizations?.bars.length ?? 0) === 0 ? (
                  <EmptyState
                    description="Numeric fields in records will appear here."
                    icon={<Server className="size-5" />}
                    title="No metrics available"
                  />
                ) : (
                  <MeasuredChart height={300}>
                    {({ height, width }) => (
                      <BarChart data={visualizations?.bars ?? []} height={height} width={width}>
                        <CartesianGrid stroke="var(--border)" strokeDasharray="3 6" vertical={false} />
                        <XAxis
                          axisLine={false}
                          dataKey="name"
                          fontSize={12}
                          stroke="var(--text-muted)"
                          tickLine={false}
                        />
                        <YAxis
                          axisLine={false}
                          fontSize={12}
                          stroke="var(--text-muted)"
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar
                          animationDuration={480}
                          dataKey="value"
                          fill="var(--chart-b)"
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    )}
                  </MeasuredChart>
                )}
              </div>
            </article>

            <article className="surface-panel min-w-0 p-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Dimension mix
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {visualizations?.dimensionKey
                  ? `Grouped by ${visualizations.dimensionKey}.`
                  : "Falls back to total records when no dimensions exist."}
              </p>
              <div className="mt-4">
                {isDetailsLoading ? (
                  <ChartSkeleton />
                ) : (visualizations?.pie.length ?? 0) === 0 ? (
                  <EmptyState
                    description="Categorical fields in records will appear here."
                    icon={<Sparkles className="size-5" />}
                    title="No dimensions available"
                  />
                ) : (
                  <MeasuredChart height={300}>
                    {({ height, width }) => (
                      <PieChart height={height} width={width}>
                        <Tooltip content={<ChartTooltip />} />
                        <Pie
                          animationDuration={520}
                          data={visualizations?.pie ?? []}
                          dataKey="value"
                          innerRadius={68}
                          nameKey="name"
                          outerRadius={104}
                          paddingAngle={3}
                        >
                          {(visualizations?.pie ?? []).map((entry, index) => (
                            <Cell
                              fill={chartColors[index % chartColors.length]}
                              key={entry.name}
                              stroke="var(--surface)"
                              strokeWidth={3}
                            />
                          ))}
                        </Pie>
                      </PieChart>
                    )}
                  </MeasuredChart>
                )}
              </div>
            </article>
          </div>
        </section>
      </section>

      <Modal
        description={confirm?.description}
        onClose={() => setConfirm(null)}
        open={Boolean(confirm)}
        title={confirm?.title ?? "Confirm action"}
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button className="btn btn-secondary focus-ring" onClick={() => setConfirm(null)} type="button">
            Cancel
          </button>
          <button
            className="btn btn-danger focus-ring"
            disabled={isDeletingDataset || isDeletingRecords}
            onClick={() => {
              if (confirm?.action === "dataset") {
                void deleteDataset();
              } else if (confirm?.action === "records") {
                void deleteRecords();
              }
            }}
            type="button"
          >
            <Trash2 className="size-4" />
            Confirm delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
