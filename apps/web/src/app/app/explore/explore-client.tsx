"use client";

import { EmptyState } from "@/components/ui-kit";
import { BarChart3, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

type Dataset = { id: string; name: string };
type DatasetDetail = {
  records: Array<{
    payload: Record<string, unknown>;
    timestamp: string;
  }>;
  schema: Array<{ name: string; type: string }>;
};
type ChartPoint = {
  date?: string;
  name?: string;
  value: number;
};

function MeasuredChart({
  children,
  height = 360
}: {
  children: (size: { height: number; width: number }) => ReactNode;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setWidth(Math.floor(element.getBoundingClientRect().width))
    );
    observer.observe(element);
    setWidth(Math.floor(element.getBoundingClientRect().width));
    return () => observer.disconnect();
  }, []);

  return <div ref={containerRef} style={{ height }}>{width ? children({ height, width }) : null}</div>;
}

export function ExploreClient({ datasets }: { datasets: Dataset[] }) {
  const [datasetId, setDatasetId] = useState(datasets[0]?.id ?? "");
  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [metric, setMetric] = useState("");
  const [groupBy, setGroupBy] = useState("");
  const [chartType, setChartType] = useState<"area" | "bar" | "line" | "pie">("area");
  const [loading, setLoading] = useState(false);

  async function loadDataset(id = datasetId) {
    if (!id) return;
    setLoading(true);
    const response = await fetch(`/api/datasets/${id}/records?include=records&pageSize=100`, {
      cache: "no-store"
    });
    const result = await response.json();
    setLoading(false);

    if (response.ok) {
      setDetail(result);
      const numeric = result.schema?.find((field: { type: string }) => field.type === "number");
      const dimension = result.schema?.find((field: { type: string }) => field.type === "string");
      setMetric((current) => current || numeric?.name || "");
      setGroupBy((current) => current || dimension?.name || "");
    }
  }

  useEffect(() => {
    void loadDataset(datasetId);
  }, [datasetId]);

  const metricFields = detail?.schema.filter((field) => field.type === "number") ?? [];
  const dimensionFields = detail?.schema.filter((field) => field.type === "string") ?? [];
  const chartData = useMemo<ChartPoint[]>(() => {
    if (!detail || !metric) return [];

    if (chartType === "pie" && groupBy) {
      const groups = new Map<string, number>();
      for (const record of detail.records) {
        const key = String(record.payload[groupBy] ?? "Unknown");
        const value = Number(record.payload[metric] ?? 0);
        groups.set(key, (groups.get(key) ?? 0) + (Number.isFinite(value) ? value : 0));
      }
      return Array.from(groups.entries()).map(([name, value]) => ({ name, value }));
    }

    return detail.records.map((record) => ({
      date: new Date(record.timestamp).toLocaleDateString(),
      value: Number(record.payload[metric] ?? 0)
    }));
  }, [chartType, detail, groupBy, metric]);

  return (
    <div className="space-y-6">
      <section className="animate-enter">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Analytics / Explore
        </p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Explore</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
          Choose a dataset, metric, grouping, and visualization to generate an analysis view.
        </p>
      </section>

      <section className="surface-panel p-5">
        <div className="grid gap-3 md:grid-cols-5">
          <select className="premium-input h-11 px-3" onChange={(event) => setDatasetId(event.target.value)} value={datasetId}>
            {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
          </select>
          <select className="premium-input h-11 px-3" onChange={(event) => setMetric(event.target.value)} value={metric}>
            <option value="">Metric</option>
            {metricFields.map((field) => <option key={field.name} value={field.name}>{field.name}</option>)}
          </select>
          <select className="premium-input h-11 px-3" onChange={(event) => setGroupBy(event.target.value)} value={groupBy}>
            <option value="">No grouping</option>
            {dimensionFields.map((field) => <option key={field.name} value={field.name}>{field.name}</option>)}
          </select>
          <select className="premium-input h-11 px-3" onChange={(event) => setChartType(event.target.value as typeof chartType)} value={chartType}>
            <option value="area">Area</option>
            <option value="line">Line</option>
            <option value="bar">Bar</option>
            <option value="pie">Pie</option>
          </select>
          <button className="btn btn-primary focus-ring" onClick={() => void loadDataset()} type="button">
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
            Generate
          </button>
        </div>
      </section>

      <section className="surface-panel p-5">
        <h2 className="text-lg font-semibold">Generated result</h2>
        <div className="mt-5">
          {chartData.length === 0 ? (
            <EmptyState description="Select a dataset and numeric metric to generate a chart." icon={<BarChart3 className="size-5" />} title="No analysis yet" />
          ) : (
            <MeasuredChart>
              {({ height, width }) => {
                if (chartType === "pie") {
                  return (
                    <PieChart height={height} width={width}>
                      <Tooltip />
                      <Pie data={chartData} dataKey="value" innerRadius={72} nameKey="name" outerRadius={118}>
                        {chartData.map((entry, index) => <Cell fill={["var(--chart-a)", "var(--chart-b)", "var(--chart-c)", "var(--chart-d)"][index % 4]} key={entry.name ?? entry.date ?? index} />)}
                      </Pie>
                    </PieChart>
                  );
                }

                if (chartType === "bar") {
                  return (
                    <BarChart data={chartData} height={height} width={width}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" stroke="var(--text-muted)" />
                      <YAxis stroke="var(--text-muted)" />
                      <Tooltip />
                      <Bar dataKey="value" fill="var(--chart-b)" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  );
                }

                if (chartType === "line") {
                  return (
                    <LineChart data={chartData} height={height} width={width}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="date" stroke="var(--text-muted)" />
                      <YAxis stroke="var(--text-muted)" />
                      <Tooltip />
                      <Line dataKey="value" dot={false} stroke="var(--accent)" strokeWidth={3} type="monotone" />
                    </LineChart>
                  );
                }

                return (
                  <AreaChart data={chartData} height={height} width={width}>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="date" stroke="var(--text-muted)" />
                    <YAxis stroke="var(--text-muted)" />
                    <Tooltip />
                    <Area dataKey="value" fill="color-mix(in srgb, var(--accent) 18%, transparent)" stroke="var(--accent)" type="monotone" />
                  </AreaChart>
                );
              }}
            </MeasuredChart>
          )}
        </div>
      </section>
    </div>
  );
}
