"use client";

import { EmptyState, Modal, Skeleton, Toast, type ToastNotice } from "@/components/ui-kit";
import Link from "next/link";
import {
  ArrowDownUp,
  CheckCircle2,
  Code2,
  Database,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  UploadCloud
} from "lucide-react";
import { useMemo, useState } from "react";

type Dataset = {
  id: string;
  name: string;
  description: string | null;
  sourceType: string;
  createdAt?: string;
  _count: {
    records: number;
  };
};

type AddMode = "choice" | "csv" | "manual" | "api";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(value);
}

function formatDate(value?: string) {
  if (!value) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(value));
}

function normalizeError(result: unknown, fallback: string) {
  if (
    result &&
    typeof result === "object" &&
    "error" in result &&
    typeof result.error === "string"
  ) {
    return result.error;
  }

  return fallback;
}

export function DataIngestionClient({
  initialDatasets
}: {
  initialDatasets: Dataset[];
}) {
  const [datasets, setDatasets] = useState(initialDatasets);
  const [selectedDatasetId, setSelectedDatasetId] = useState(
    initialDatasets[0]?.id ?? ""
  );
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"name" | "records" | "created">("created");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Dataset | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [mode, setMode] = useState<AddMode>("choice");
  const [datasetName, setDatasetName] = useState("");
  const [datasetDescription, setDatasetDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingManual, setIsSavingManual] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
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

  const selectedDataset = useMemo(
    () => datasets.find((dataset) => dataset.id === selectedDatasetId),
    [datasets, selectedDatasetId]
  );
  const filteredDatasets = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const filtered = needle
      ? datasets.filter((dataset) =>
          `${dataset.name} ${dataset.description ?? ""}`.toLowerCase().includes(needle)
        )
      : datasets;

    return [...filtered].sort((left, right) => {
      if (sort === "name") {
        return left.name.localeCompare(right.name);
      }

      if (sort === "records") {
        return right._count.records - left._count.records;
      }

      return (right.createdAt ?? "").localeCompare(left.createdAt ?? "");
    });
  }, [datasets, search, sort]);
  const totalRecords = datasets.reduce((sum, dataset) => sum + dataset._count.records, 0);

  async function refreshDatasets() {
    const response = await fetch("/api/datasets", { cache: "no-store" });
    const result = (await response.json()) as { datasets?: Dataset[]; error?: string };

    if (response.ok && result.datasets) {
      setDatasets(result.datasets);

      if (!selectedDatasetId && result.datasets[0]) {
        setSelectedDatasetId(result.datasets[0].id);
      }

      return;
    }

    setNotice({
      type: "error",
      message: result.error ?? "Datasets could not be refreshed."
    });
  }

  async function createDataset() {
    setIsCreating(true);

    try {
      const response = await fetch("/api/datasets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: datasetName,
          description: datasetDescription
        })
      });
      const result = (await response.json()) as { dataset?: Dataset; error?: string };

      if (!response.ok || !result.dataset) {
        throw new Error(result.error ?? "Dataset creation failed.");
      }

      await refreshDatasets();
      setSelectedDatasetId(result.dataset.id);
      setDatasetName("");
      setDatasetDescription("");
      setNotice({ type: "success", message: "Dataset created." });
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Dataset creation failed."
      });
    } finally {
      setIsCreating(false);
    }
  }

  async function uploadCsv(formData: FormData) {
    if (!selectedDatasetId) {
      setNotice({ type: "error", message: "Create or select a dataset first." });
      return;
    }

    setIsUploading(true);

    try {
      const response = await fetch(
        `/api/datasets/${selectedDatasetId}/records/upload`,
        {
          method: "POST",
          body: formData
        }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(normalizeError(result, "CSV upload failed."));
      }

      const inserted = result && typeof result === "object" && "inserted" in result
        ? Number(result.inserted)
        : 0;

      await refreshDatasets();
      setNotice({
        type: "success",
        message: `${inserted} CSV row${inserted === 1 ? "" : "s"} imported.`
      });
      setModalOpen(false);
      setMode("choice");
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "CSV upload failed."
      });
    } finally {
      setIsUploading(false);
    }
  }

  async function saveManualRecord() {
    if (!selectedDatasetId) {
      setNotice({ type: "error", message: "Create or select a dataset first." });
      return;
    }

    let record: unknown;

    try {
      record = JSON.parse(manualJson);
    } catch {
      setNotice({ type: "error", message: "Manual record must be valid JSON." });
      return;
    }

    setIsSavingManual(true);

    try {
      const response = await fetch(
        `/api/datasets/${selectedDatasetId}/records/manual`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ record })
        }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(normalizeError(result, "Manual save failed."));
      }

      await refreshDatasets();
      setNotice({ type: "success", message: "Manual record saved." });
      setModalOpen(false);
      setMode("choice");
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Manual save failed."
      });
    } finally {
      setIsSavingManual(false);
    }
  }

  async function deleteDataset(datasetId: string) {
    const dataset = datasets.find((candidate) => candidate.id === datasetId);

    if (!dataset) {
      return;
    }

    const response = await fetch(`/api/datasets/${datasetId}`, { method: "DELETE" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({
        type: "error",
        message: normalizeError(result, "Dataset could not be deleted.")
      });
      return;
    }

    setNotice({ type: "success", message: "Dataset deleted." });
    setSelectedRows((current) => current.filter((id) => id !== datasetId));
    setDeleteTarget(null);
    await refreshDatasets();
  }

  async function deleteSelectedDatasets() {
    for (const datasetId of selectedRows) {
      const response = await fetch(`/api/datasets/${datasetId}`, { method: "DELETE" });

      if (!response.ok) {
        setNotice({ type: "error", message: "Some datasets could not be deleted." });
        await refreshDatasets();
        return;
      }
    }

    setSelectedRows([]);
    setBulkDeleteOpen(false);
    setNotice({ type: "success", message: "Selected datasets deleted." });
    await refreshDatasets();
  }

  function openAddData(nextMode: AddMode = "choice") {
    setMode(nextMode);
    setModalOpen(true);
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Data / Ingestion
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)] sm:text-4xl">
            Data
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            Manage, inspect and ingest datasets for your realtime dashboard.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary focus-ring" onClick={() => openAddData("csv")} type="button">
            <UploadCloud className="size-4" />
            Import CSV
          </button>
          <button className="btn btn-secondary focus-ring" onClick={() => openAddData("manual")} type="button">
            <Code2 className="size-4" />
            Add manually
          </button>
          <button className="btn btn-primary focus-ring" onClick={() => openAddData()} type="button">
            <Plus className="size-4" />
            Add data
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="surface-panel p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Datasets
          </p>
          <p className="mt-3 text-3xl font-semibold">{formatNumber(datasets.length)}</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">active sources</p>
        </article>
        <article className="surface-panel p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Records
          </p>
          <p className="mt-3 text-3xl font-semibold">{formatNumber(totalRecords)}</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">stored across datasets</p>
        </article>
        <article className="surface-panel p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Active dataset
          </p>
          <p className="mt-3 truncate text-xl font-semibold">
            {selectedDataset?.name ?? "None selected"}
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {selectedDataset
              ? `${formatNumber(selectedDataset._count.records)} records`
              : "Create or select one"}
          </p>
        </article>
      </section>

      <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <article className="surface-panel min-w-0 overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-[var(--border)] p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Dataset registry
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Search, sort, select, and delete dashboard datasets.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedRows.length > 0 ? (
                <button className="btn btn-danger focus-ring" onClick={() => setBulkDeleteOpen(true)} type="button">
                  <Trash2 className="size-4" />
                  Delete {selectedRows.length}
                </button>
              ) : null}
              <label className="relative block min-w-64">
                <span className="sr-only">Search datasets</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  className="premium-input h-10 pl-9 pr-3 text-sm"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search datasets"
                  type="search"
                  value={search}
                />
              </label>
              <label className="relative block">
                <span className="sr-only">Sort datasets</span>
                <select
                  className="premium-input h-10 min-w-36 px-3 text-sm"
                  onChange={(event) => setSort(event.target.value as "name" | "records" | "created")}
                  value={sort}
                >
                  <option value="created">Newest</option>
                  <option value="name">Name</option>
                  <option value="records">Records</option>
                </select>
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-[var(--surface)] text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <tr>
                  <th className="w-12 px-5 py-4">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="px-5 py-4">Dataset</th>
                  <th className="px-5 py-4">Records</th>
                  <th className="px-5 py-4">Created</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredDatasets.map((dataset) => {
                  const checked = selectedRows.includes(dataset.id);

                  return (
                    <tr
                      className="transition hover:bg-[color-mix(in_srgb,var(--surface-raised)_68%,transparent)]"
                      key={dataset.id}
                    >
                      <td className="px-5 py-4">
                        <input
                          aria-label={`Select ${dataset.name}`}
                          checked={checked}
                          className="size-4 accent-[var(--accent)]"
                          onChange={(event) => {
                            setSelectedRows((current) =>
                              event.target.checked
                                ? [...current, dataset.id]
                                : current.filter((id) => id !== dataset.id)
                            );
                          }}
                          type="checkbox"
                        />
                      </td>
                      <td className="px-5 py-4">
                        <button
                          className="focus-ring flex max-w-md items-center gap-3 rounded-[var(--radius-sm)] text-left"
                          onClick={() => setSelectedDatasetId(dataset.id)}
                          type="button"
                        >
                          <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]">
                            <Database className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-[var(--text-primary)]">
                              {dataset.name}
                            </span>
                            <span className="mt-1 block truncate text-xs text-[var(--text-secondary)]">
                              {dataset.description || "No description"}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {formatNumber(dataset._count.records)}
                      </td>
                      <td className="px-5 py-4 text-[var(--text-secondary)]">
                        {formatDate(dataset.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--success)_24%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--success)]">
                          <span className="size-2 rounded-full bg-[var(--success)]" />
                          Live
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <Link
                            className="btn btn-secondary focus-ring min-h-9 px-3"
                            href={`/app/data/${dataset.id}`}
                          >
                            Open
                          </Link>
                          <button
                            className="btn btn-danger focus-ring min-h-9 px-3"
                            onClick={() => setDeleteTarget(dataset)}
                            type="button"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {datasets.length === 0 ? (
            <div className="p-5">
              <EmptyState
                action={
                  <button className="btn btn-primary focus-ring" onClick={() => openAddData()} type="button">
                    Add your first dataset
                  </button>
                }
                description="Create a dataset, import CSV records, or add a manual JSON event."
                icon={<FileSpreadsheet className="size-5" />}
                title="No datasets yet"
              />
            </div>
          ) : null}

          {datasets.length > 0 && filteredDatasets.length === 0 ? (
            <div className="p-5">
              <EmptyState
                description="Try clearing your search or choosing another sort."
                icon={<Search className="size-5" />}
                title="No matching datasets"
              />
            </div>
          ) : null}
        </article>

        <aside className="space-y-5">
          <section className="surface-panel p-5">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Dataset preview
            </h2>
            {selectedDataset ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-raised)_65%,transparent)] p-4">
                  <p className="text-lg font-semibold">{selectedDataset.name}</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                    {selectedDataset.description || "This dataset is ready for records."}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div className="thin-panel p-3">
                    <dt className="text-[var(--text-muted)]">Records</dt>
                    <dd className="mt-1 font-semibold">
                      {formatNumber(selectedDataset._count.records)}
                    </dd>
                  </div>
                  <div className="thin-panel p-3">
                    <dt className="text-[var(--text-muted)]">Source</dt>
                    <dd className="mt-1 font-semibold">{selectedDataset.sourceType}</dd>
                  </div>
                </dl>
                <button className="btn btn-primary focus-ring w-full" onClick={() => openAddData("choice")} type="button">
                  <Plus className="size-4" />
                  Add records
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <Skeleton className="h-32" />
              </div>
            )}
          </section>

          <section className="surface-panel p-5">
            <div className="flex items-center gap-3">
              <ArrowDownUp className="size-5 text-[var(--accent)]" />
              <div>
                <h2 className="text-base font-semibold">Ingestion health</h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Server-side validation enabled
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-3 text-sm text-[var(--text-secondary)]">
              {["CSV row limits", "JSON shape validation", "Dataset ownership"].map((item) => (
                <p className="flex items-center gap-2" key={item}>
                  <CheckCircle2 className="size-4 text-[var(--success)]" />
                  {item}
                </p>
              ))}
            </div>
          </section>
        </aside>
      </section>

      <Modal
        description="Choose an ingestion path. All records are linked to the selected dataset."
        onClose={() => {
          setModalOpen(false);
          setMode("choice");
        }}
        open={modalOpen}
        title="Add data"
      >
        {mode === "choice" ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                label: "Upload CSV",
                description: "Import a local CSV file.",
                icon: <UploadCloud className="size-5" />,
                mode: "csv" as const
              },
              {
                label: "Manual Entry",
                description: "Paste one JSON record.",
                icon: <Code2 className="size-5" />,
                mode: "manual" as const
              },
              {
                label: "API Source",
                description: "Connector coming later.",
                icon: <Database className="size-5" />,
                mode: "api" as const
              }
            ].map((option) => (
              <button
                className="focus-ring rounded-[var(--radius-md)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-raised)_70%,transparent)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--border-strong)]"
                key={option.label}
                onClick={() => setMode(option.mode)}
                type="button"
              >
                <span className="grid size-10 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
                  {option.icon}
                </span>
                <span className="mt-4 block text-sm font-semibold text-[var(--text-primary)]">
                  {option.label}
                </span>
                <span className="mt-2 block text-xs leading-5 text-[var(--text-secondary)]">
                  {option.description}
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {mode === "csv" ? (
          <form action={uploadCsv} className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--text-secondary)]">
                Target dataset
              </span>
              <select
                className="premium-input h-11 px-3 text-sm"
                onChange={(event) => setSelectedDatasetId(event.target.value)}
                value={selectedDatasetId}
              >
                {datasets.map((dataset) => (
                  <option key={dataset.id} value={dataset.id}>
                    {dataset.name}
                  </option>
                ))}
              </select>
            </label>
            <label
              className={`grid min-h-44 cursor-pointer place-items-center rounded-[var(--radius-md)] border border-dashed p-6 text-center transition ${
                dragActive
                  ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
                  : "border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--surface-raised)_58%,transparent)]"
              }`}
              onDragEnter={() => setDragActive(true)}
              onDragLeave={() => setDragActive(false)}
              onDrop={() => setDragActive(false)}
            >
              <input
                accept=".csv,text/csv"
                className="sr-only"
                name="file"
                required
                type="file"
              />
              <span>
                <span className="mx-auto grid size-12 place-items-center rounded-[var(--radius-sm)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
                  <UploadCloud className="size-6" />
                </span>
                <span className="mt-4 block text-sm font-semibold text-[var(--text-primary)]">
                  Drop CSV here or click to browse
                </span>
                <span className="mt-2 block text-xs text-[var(--text-secondary)]">
                  Server-side parsing, validation, and insertion.
                </span>
              </span>
            </label>
            {isUploading ? (
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-raised)]">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-[var(--accent)]" />
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <button className="btn btn-ghost focus-ring" onClick={() => setMode("choice")} type="button">
                Back
              </button>
              <button className="btn btn-primary focus-ring" disabled={!selectedDatasetId || isUploading} type="submit">
                {isUploading ? "Processing..." : "Import CSV"}
              </button>
            </div>
          </form>
        ) : null}

        {mode === "manual" ? (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--text-secondary)]">
                Target dataset
              </span>
              <select
                className="premium-input h-11 px-3 text-sm"
                onChange={(event) => setSelectedDatasetId(event.target.value)}
                value={selectedDatasetId}
              >
                {datasets.map((dataset) => (
                  <option key={dataset.id} value={dataset.id}>
                    {dataset.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--text-secondary)]">
                JSON record
              </span>
              <textarea
                className="premium-input min-h-64 px-3 py-3 font-mono text-sm"
                onChange={(event) => setManualJson(event.target.value)}
                value={manualJson}
              />
            </label>
            <div className="flex justify-between gap-3">
              <button className="btn btn-ghost focus-ring" onClick={() => setMode("choice")} type="button">
                Back
              </button>
              <button
                className="btn btn-primary focus-ring"
                disabled={!selectedDatasetId || isSavingManual}
                onClick={() => void saveManualRecord()}
                type="button"
              >
                {isSavingManual ? "Saving..." : "Save record"}
              </button>
            </div>
          </div>
        ) : null}

        {mode === "api" ? (
          <EmptyState
            description="API source setup is intentionally reserved for the next backend phase."
            icon={<Database className="size-5" />}
            title="API sources coming later"
          />
        ) : null}

        <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-raised)_58%,transparent)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Create dataset</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1.2fr_auto]">
            <input
              className="premium-input h-10 px-3 text-sm"
              onChange={(event) => setDatasetName(event.target.value)}
              placeholder="Dataset name"
              type="text"
              value={datasetName}
            />
            <input
              className="premium-input h-10 px-3 text-sm"
              onChange={(event) => setDatasetDescription(event.target.value)}
              placeholder="Description"
              type="text"
              value={datasetDescription}
            />
            <button
              className="btn btn-secondary focus-ring"
              disabled={!datasetName.trim() || isCreating}
              onClick={() => void createDataset()}
              type="button"
            >
              {isCreating ? "Creating..." : "Create"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        description={
          deleteTarget
            ? "This removes the dataset and every record attached to it."
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : "Delete dataset"}
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button className="btn btn-secondary focus-ring" onClick={() => setDeleteTarget(null)} type="button">
            Cancel
          </button>
          <button
            className="btn btn-danger focus-ring"
            onClick={() => {
              if (deleteTarget) {
                void deleteDataset(deleteTarget.id);
              }
            }}
            type="button"
          >
            <Trash2 className="size-4" />
            Delete dataset
          </button>
        </div>
      </Modal>

      <Modal
        description="This removes every selected dataset and all connected records."
        onClose={() => setBulkDeleteOpen(false)}
        open={bulkDeleteOpen}
        title={`Delete ${selectedRows.length} selected dataset${selectedRows.length === 1 ? "" : "s"}?`}
      >
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button className="btn btn-secondary focus-ring" onClick={() => setBulkDeleteOpen(false)} type="button">
            Cancel
          </button>
          <button
            className="btn btn-danger focus-ring"
            onClick={() => void deleteSelectedDatasets()}
            type="button"
          >
            <Trash2 className="size-4" />
            Delete selected
          </button>
        </div>
      </Modal>
    </div>
  );
}
