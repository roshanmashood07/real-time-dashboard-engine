"use client";

import { EmptyState, Modal, Toast, type ToastNotice } from "@/components/ui-kit";
import { Database, Pencil, PlugZap, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Dataset = { id: string; name: string };
type Source = {
  id: string;
  dataset?: Dataset | null;
  datasetId?: string | null;
  enabled: boolean;
  lastTestedAt?: string | null;
  name: string;
  status: string;
  type: string;
};

function formatDate(value?: string | null) {
  return value ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Never";
}

export function SourcesClient({ datasets }: { datasets: Dataset[] }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [form, setForm] = useState({
    datasetId: datasets[0]?.id ?? "",
    enabled: true,
    name: "",
    type: "FILE"
  });

  const stats = useMemo(() => ({
    connected: sources.filter((source) => source.status === "CONNECTED").length,
    errors: sources.filter((source) => source.status === "ERROR").length,
    total: sources.length
  }), [sources]);

  async function loadSources() {
    const response = await fetch("/api/sources", { cache: "no-store" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Sources could not be loaded." });
      return;
    }

    setSources(result.sources ?? []);
  }

  useEffect(() => {
    void loadSources();
  }, []);

  function openCreateSource() {
    setEditingSource(null);
    setForm({
      datasetId: datasets[0]?.id ?? "",
      enabled: true,
      name: "",
      type: "FILE"
    });
    setModalOpen(true);
  }

  function openEditSource(source: Source) {
    setEditingSource(source);
    setForm({
      datasetId: source.datasetId ?? source.dataset?.id ?? datasets[0]?.id ?? "",
      enabled: source.enabled,
      name: source.name,
      type: source.type
    });
    setModalOpen(true);
  }

  async function saveSourceForm() {
    const response = await fetch(editingSource ? `/api/sources/${editingSource.id}` : "/api/sources", {
      method: editingSource ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Source could not be saved." });
      return;
    }

    setModalOpen(false);
    setEditingSource(null);
    setForm({ ...form, name: "" });
    setNotice({ type: "success", message: editingSource ? "Source updated." : "Source created." });
    await loadSources();
  }

  async function toggleSource(source: Source) {
    const response = await fetch(`/api/sources/${source.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !source.enabled })
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Source could not be updated." });
      return;
    }

    await loadSources();
  }

  async function testSource(source: Source) {
    const response = await fetch(`/api/sources/${source.id}/test`, { method: "POST" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Connection test failed." });
      return;
    }

    setNotice({ type: "success", message: result.message ?? "Connection test complete." });
    await loadSources();
  }

  async function deleteSource(source: Source) {
    const response = await fetch(`/api/sources/${source.id}`, { method: "DELETE" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Source could not be deleted." });
      return;
    }

    setNotice({ type: "success", message: "Source deleted." });
    await loadSources();
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Data / Sources
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Sources</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            Manage CSV, manual, and REST API source definitions for your datasets.
          </p>
        </div>
        <button className="btn btn-primary focus-ring" onClick={openCreateSource} type="button">
          <Plus className="size-4" />
          Add source
        </button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["Sources", stats.total],
          ["Connected", stats.connected],
          ["Errors", stats.errors]
        ].map(([label, value]) => (
          <article className="surface-panel p-5" key={label}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">{label}</p>
            <p className="mt-3 text-3xl font-semibold">{value}</p>
          </article>
        ))}
      </section>

      <section className="surface-panel overflow-hidden">
        {sources.length === 0 ? (
          <div className="p-5">
            <EmptyState description="Add a CSV, manual, or REST API source definition." icon={<PlugZap className="size-5" />} title="No sources configured" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-4">Source</th>
                  <th className="px-5 py-4">Type</th>
                  <th className="px-5 py-4">Dataset</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Last tested</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sources.map((source) => (
                  <tr key={source.id}>
                    <td className="px-5 py-4 font-semibold">{source.name}</td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{source.type}</td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{source.dataset?.name ?? datasets.find((dataset) => dataset.id === source.datasetId)?.name ?? "Unlinked"}</td>
                    <td className="px-5 py-4 text-[var(--accent)]">{source.status}</td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{formatDate(source.lastTestedAt)}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => void testSource(source)} type="button">Test</button>
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => void toggleSource(source)} type="button">{source.enabled ? "Disable" : "Enable"}</button>
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => openEditSource(source)} type="button"><Pencil className="size-4" /></button>
                        <button className="btn btn-danger focus-ring min-h-9 px-3" onClick={() => void deleteSource(source)} type="button"><Trash2 className="size-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        description="Create or edit a source definition. REST API sources are configuration-required until connector credentials are added."
        onClose={() => {
          setModalOpen(false);
          setEditingSource(null);
        }}
        open={modalOpen}
        title={editingSource ? "Edit source" : "Add source"}
      >
        <div className="space-y-3">
          <input className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Source name" value={form.name} />
          <select className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, type: event.target.value })} value={form.type}>
            <option value="FILE">CSV</option>
            <option value="MANUAL">Manual</option>
            <option value="API">REST API</option>
          </select>
          <select className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, datasetId: event.target.value })} value={form.datasetId}>
            {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
          </select>
          <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
            <input
              checked={form.enabled}
              className="size-4 accent-[var(--accent)]"
              onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
              type="checkbox"
            />
            Source enabled
          </label>
          <button className="btn btn-primary focus-ring w-full" disabled={!form.name.trim()} onClick={() => void saveSourceForm()} type="button">
            <Database className="size-4" />
            {editingSource ? "Save source" : "Create source"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
