"use client";

import { EmptyState, Modal, Toast, type ToastNotice } from "@/components/ui-kit";
import {
  Code2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Save,
  Search,
  Trash2,
  UploadCloud
} from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Dataset = {
  id: string;
  createdAt: string;
  description: string | null;
  name: string;
  sourceType: string;
  updatedAt?: string;
  _count: { records: number };
};

type RecordRow = {
  id: string;
  createdAt: string;
  dimensions?: Record<string, unknown>;
  metrics?: Record<string, unknown>;
  payload: Record<string, unknown>;
  timestamp: string;
};

type SchemaField = {
  fillRate: number;
  name: string;
  nulls: number;
  type: string;
  unique: number;
};

type DatasetPayload = {
  activityLogs?: Array<{
    createdAt: string;
    id: string;
    message: string;
    type: string;
  }>;
  dataset: Dataset;
  pagination?: { page: number; pageSize: number; total: number };
  records: RecordRow[];
  schema: SchemaField[];
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function csvEscape(value: unknown) {
  const stringValue = String(value ?? "");

  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replaceAll('"', '""')}"`;
  }

  return stringValue;
}

export function DatasetDetailClient({
  initialData
}: {
  initialData: DatasetPayload;
}) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<"overview" | "records" | "schema" | "activity">("overview");
  const [search, setSearch] = useState("");
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [name, setName] = useState(data.dataset.name);
  const [description, setDescription] = useState(data.dataset.description ?? "");
  const [manualJson, setManualJson] = useState(
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        source: "manual",
        value: 42
      },
      null,
      2
    )
  );
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [loading, setLoading] = useState(false);

  const filteredRecords = useMemo(() => {
    const needle = search.trim().toLowerCase();

    if (!needle) {
      return data.records;
    }

    return data.records.filter((record) =>
      JSON.stringify(record.payload).toLowerCase().includes(needle)
    );
  }, [data.records, search]);
  const metricNames = data.schema
    .filter((field) => field.type === "number")
    .map((field) => field.name);

  async function refresh() {
    setLoading(true);
    const response = await fetch(
      `/api/datasets/${data.dataset.id}/records?include=records&q=${encodeURIComponent(search)}`,
      { cache: "no-store" }
    );
    const result = await response.json();
    setLoading(false);

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Dataset could not be refreshed." });
      return;
    }

    setData((current) => ({
      ...result,
      activityLogs: result.activityLogs ?? current.activityLogs
    }));
  }

  async function saveDataset() {
    const response = await fetch(`/api/datasets/${data.dataset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description, name })
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Dataset could not be updated." });
      return;
    }

    setData((current) => ({
      ...current,
      dataset: { ...current.dataset, ...result.dataset }
    }));
    setEditOpen(false);
    setNotice({ type: "success", message: "Dataset updated." });
    router.refresh();
  }

  async function saveManualRecord() {
    let record: unknown;

    try {
      record = JSON.parse(manualJson);
    } catch {
      setNotice({ type: "error", message: "Manual record must be valid JSON." });
      return;
    }

    const response = await fetch(`/api/datasets/${data.dataset.id}/records/manual`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ record })
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Record could not be saved." });
      return;
    }

    setManualOpen(false);
    setNotice({ type: "success", message: "Manual record saved." });
    await refresh();
  }

  async function uploadCsv(formData: FormData) {
    const response = await fetch(`/api/datasets/${data.dataset.id}/records/upload`, {
      method: "POST",
      body: formData
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "CSV import failed." });
      return;
    }

    setUploadOpen(false);
    setNotice({ type: "success", message: `${result.inserted} rows imported.` });
    await refresh();
  }

  async function deleteSelectedRecords() {
    const response = await fetch(
      `/api/datasets/${data.dataset.id}/records?ids=${selectedRecordIds.join(",")}`,
      { method: "DELETE" }
    );
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Records could not be deleted." });
      return;
    }

    setSelectedRecordIds([]);
    setNotice({ type: "success", message: `${result.deleted} records deleted.` });
    await refresh();
  }

  async function deleteDataset() {
    const response = await fetch(`/api/datasets/${data.dataset.id}`, { method: "DELETE" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Dataset could not be deleted." });
      return;
    }

    router.push("/app/data");
  }

  function exportCsv() {
    const keys = Array.from(
      new Set(data.records.flatMap((record) => Object.keys(record.payload)))
    );
    const rows = [
      keys.join(","),
      ...data.records.map((record) =>
        keys.map((key) => csvEscape(record.payload[key])).join(",")
      )
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${data.dataset.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Data / Dataset Detail
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{data.dataset.name}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            {data.dataset.description || "Inspect records, schema, and ingestion history."}
          </p>
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Created {formatDate(data.dataset.createdAt)} · Updated{" "}
            {formatDate(data.dataset.updatedAt ?? data.dataset.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary focus-ring" onClick={() => setManualOpen(true)} type="button">
            <Code2 className="size-4" />
            Add record
          </button>
          <button className="btn btn-secondary focus-ring" onClick={() => setUploadOpen(true)} type="button">
            <UploadCloud className="size-4" />
            Import CSV
          </button>
          <button className="btn btn-secondary focus-ring" onClick={exportCsv} type="button">
            <Download className="size-4" />
            Export
          </button>
          <button className="btn btn-secondary focus-ring" onClick={() => setEditOpen(true)} type="button">
            <Save className="size-4" />
            Rename
          </button>
          <button className="btn btn-danger focus-ring" onClick={() => void deleteDataset()} type="button">
            <Trash2 className="size-4" />
            Delete
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Records", data.dataset._count.records],
          ["Columns", data.schema.length],
          ["Numeric fields", metricNames.length],
          ["Source", data.dataset.sourceType]
        ].map(([label, value]) => (
          <article className="surface-panel p-5" key={label}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {label}
            </p>
            <p className="mt-3 text-2xl font-semibold">{value}</p>
          </article>
        ))}
      </section>

      <div className="thin-panel flex flex-wrap gap-2 p-1">
        {["overview", "records", "schema", "activity"].map((item) => (
          <button
            className={`btn focus-ring min-h-9 px-3 text-xs ${tab === item ? "btn-primary" : "btn-ghost"}`}
            key={item}
            onClick={() => setTab(item as typeof tab)}
            type="button"
          >
            {item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <section className="grid gap-5 lg:grid-cols-2">
          <article className="surface-panel p-5">
            <h2 className="text-lg font-semibold">Recent records</h2>
            <div className="mt-4 space-y-3">
              {data.records.slice(0, 5).map((record) => (
                <div className="thin-panel p-3" key={record.id}>
                  <p className="text-sm font-semibold">{formatDate(record.timestamp)}</p>
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                    {JSON.stringify(record.payload)}
                  </p>
                </div>
              ))}
            </div>
          </article>
          <article className="surface-panel p-5">
            <h2 className="text-lg font-semibold">Detected schema</h2>
            <div className="mt-4 space-y-3">
              {data.schema.slice(0, 6).map((field) => (
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-3" key={field.name}>
                  <span className="font-medium">{field.name}</span>
                  <span className="text-sm text-[var(--text-secondary)]">{field.type}</span>
                </div>
              ))}
            </div>
          </article>
        </section>
      ) : null}

      {tab === "records" ? (
        <section className="surface-panel overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-[var(--border)] p-5 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block min-w-72">
              <span className="sr-only">Search records</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                className="premium-input h-10 pl-9 pr-3 text-sm"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search record payload"
                value={search}
              />
            </label>
            <div className="flex gap-2">
              <button className="btn btn-secondary focus-ring" onClick={() => void refresh()} type="button">
                <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                className="btn btn-danger focus-ring"
                disabled={selectedRecordIds.length === 0}
                onClick={() => void deleteSelectedRecords()}
                type="button"
              >
                <Trash2 className="size-4" />
                Delete selected
              </button>
            </div>
          </div>
          {filteredRecords.length === 0 ? (
            <div className="p-5">
              <EmptyState
                description="This dataset does not contain records matching the current search."
                icon={<FileSpreadsheet className="size-5" />}
                title="No records"
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-4">Select</th>
                    <th className="px-5 py-4">Timestamp</th>
                    <th className="px-5 py-4">Payload</th>
                    <th className="px-5 py-4">Metrics</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredRecords.map((record) => (
                    <tr className="hover:bg-[color-mix(in_srgb,var(--surface-raised)_60%,transparent)]" key={record.id}>
                      <td className="px-5 py-4">
                        <input
                          checked={selectedRecordIds.includes(record.id)}
                          className="size-4 accent-[var(--accent)]"
                          onChange={(event) =>
                            setSelectedRecordIds((current) =>
                              event.target.checked
                                ? [...current, record.id]
                                : current.filter((id) => id !== record.id)
                            )
                          }
                          type="checkbox"
                        />
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {formatDate(record.timestamp)}
                      </td>
                      <td className="max-w-xl px-5 py-4">
                        <code className="block truncate text-xs text-[var(--text-secondary)]">
                          {JSON.stringify(record.payload)}
                        </code>
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {Object.keys(record.metrics ?? {}).join(", ") || "None"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {tab === "schema" ? (
        <section className="surface-panel overflow-hidden">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-4">Column</th>
                <th className="px-5 py-4">Type</th>
                <th className="px-5 py-4">Nulls</th>
                <th className="px-5 py-4">Unique</th>
                <th className="px-5 py-4">Fill rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.schema.map((field) => (
                <tr key={field.name}>
                  <td className="px-5 py-4 font-semibold">{field.name}</td>
                  <td className="px-5 py-4 text-[var(--text-secondary)]">{field.type}</td>
                  <td className="px-5 py-4 text-[var(--text-secondary)]">{field.nulls}</td>
                  <td className="px-5 py-4 text-[var(--text-secondary)]">{field.unique}</td>
                  <td className="px-5 py-4 text-[var(--text-secondary)]">{field.fillRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === "activity" ? (
        <section className="surface-panel p-5">
          <h2 className="text-lg font-semibold">Activity log</h2>
          <div className="mt-4 space-y-3">
            {(data.activityLogs ?? []).length === 0 ? (
              <EmptyState
                description="No activity has been recorded for this dataset yet."
                icon={<RefreshCw className="size-5" />}
                title="No activity yet"
              />
            ) : (
              (data.activityLogs ?? []).map((activity) => (
                <div className="thin-panel p-3" key={activity.id}>
                  <p className="text-sm font-semibold">{activity.type.replaceAll("_", " ")}</p>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">{activity.message}</p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">{formatDate(activity.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      <Modal
        description="Change the dataset display name and description."
        onClose={() => setEditOpen(false)}
        open={editOpen}
        title="Rename dataset"
      >
        <div className="space-y-3">
          <input className="premium-input h-11 px-3" onChange={(event) => setName(event.target.value)} value={name} />
          <textarea className="premium-input min-h-28 px-3 py-3" onChange={(event) => setDescription(event.target.value)} value={description} />
          <button className="btn btn-primary focus-ring w-full" onClick={() => void saveDataset()} type="button">
            Save changes
          </button>
        </div>
      </Modal>

      <Modal
        description="Paste one flat JSON object. It will be validated server-side."
        onClose={() => setManualOpen(false)}
        open={manualOpen}
        title="Add record"
      >
        <textarea className="premium-input min-h-64 px-3 py-3 font-mono text-sm" onChange={(event) => setManualJson(event.target.value)} value={manualJson} />
        <button className="btn btn-primary focus-ring mt-4 w-full" onClick={() => void saveManualRecord()} type="button">
          Save record
        </button>
      </Modal>

      <Modal
        description="Import a CSV into this dataset."
        onClose={() => setUploadOpen(false)}
        open={uploadOpen}
        title="Import CSV"
      >
        <form action={uploadCsv} className="space-y-4">
          <label className="grid min-h-40 cursor-pointer place-items-center rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--surface-raised)_58%,transparent)] p-6 text-center">
            <input accept=".csv,text/csv" className="sr-only" name="file" required type="file" />
            <span>
              <UploadCloud className="mx-auto size-8 text-[var(--accent)]" />
              <span className="mt-3 block text-sm font-semibold">Choose a CSV file</span>
            </span>
          </label>
          <button className="btn btn-primary focus-ring w-full" type="submit">
            Import CSV
          </button>
        </form>
      </Modal>
    </div>
  );
}
