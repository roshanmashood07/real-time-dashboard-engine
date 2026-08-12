"use client";

import { EmptyState, Modal, Toast, type ToastNotice } from "@/components/ui-kit";
import { Bell, CheckCircle2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Dataset = { id: string; name: string };
type AlertItem = {
  id: string;
  condition: string;
  currentValue?: number | null;
  dataset?: Dataset;
  datasetId: string;
  datasetName?: string;
  enabled: boolean;
  evaluationWindow: string;
  lastTriggeredAt?: string | null;
  metric: string;
  name: string;
  severity: string;
  status: string;
  threshold: number;
};
type AlertEvent = {
  id: string;
  alert?: { id: string; name: string };
  alertId: string;
  createdAt: string;
  message: string;
  status: string;
  value?: number | null;
};

function statusClass(status: string) {
  if (status === "TRIGGERED" || status === "CRITICAL") {
    return "text-[var(--danger)]";
  }

  if (status === "ACKNOWLEDGED") {
    return "text-[var(--warning)]";
  }

  if (status === "RESOLVED" || status === "ACTIVE") {
    return "text-[var(--success)]";
  }

  return "text-[var(--text-muted)]";
}

export function AlertsClient({ datasets }: { datasets: Dataset[] }) {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAlert, setEditingAlert] = useState<AlertItem | null>(null);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({
    condition: "GREATER_THAN",
    datasetId: datasets[0]?.id ?? "",
    evaluationWindow: "30d",
    metric: "",
    name: "",
    severity: "MEDIUM",
    threshold: "100"
  });

  const filteredAlerts = useMemo(() => {
    const needle = query.trim().toLowerCase();

    if (!needle) {
      return alerts;
    }

    return alerts.filter((alert) =>
      `${alert.name} ${alert.metric} ${alert.dataset?.name ?? alert.datasetName ?? ""}`
        .toLowerCase()
        .includes(needle)
    );
  }, [alerts, query]);
  const stats = {
    active: alerts.filter((alert) => alert.enabled).length,
    critical: alerts.filter((alert) => alert.severity === "CRITICAL").length,
    resolved: alerts.filter((alert) => alert.status === "RESOLVED").length,
    triggered: alerts.filter((alert) => alert.status === "TRIGGERED").length
  };

  async function loadAlerts() {
    const response = await fetch("/api/alerts", { cache: "no-store" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alerts could not be loaded." });
      return;
    }

    setAlerts(result.alerts ?? []);
    setEvents(result.events ?? []);
  }

  useEffect(() => {
    void loadAlerts();
  }, []);

  function openCreateAlert() {
    setEditingAlert(null);
    setForm({
      condition: "GREATER_THAN",
      datasetId: datasets[0]?.id ?? "",
      evaluationWindow: "30d",
      metric: "",
      name: "",
      severity: "MEDIUM",
      threshold: "100"
    });
    setModalOpen(true);
  }

  function openEditAlert(alert: AlertItem) {
    setEditingAlert(alert);
    setForm({
      condition: alert.condition,
      datasetId: alert.datasetId,
      evaluationWindow: alert.evaluationWindow,
      metric: alert.metric,
      name: alert.name,
      severity: alert.severity,
      threshold: String(alert.threshold)
    });
    setModalOpen(true);
  }

  async function saveAlertForm() {
    const response = await fetch(editingAlert ? `/api/alerts/${editingAlert.id}` : "/api/alerts", {
      method: editingAlert ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        threshold: Number(form.threshold)
      })
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert could not be saved." });
      return;
    }

    setModalOpen(false);
    setEditingAlert(null);
    setNotice({ type: "success", message: editingAlert ? "Alert updated." : "Alert created." });
    await loadAlerts();
  }

  async function patchAlert(alert: AlertItem, updates: Partial<AlertItem>) {
    const response = await fetch(`/api/alerts/${alert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates)
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert could not be updated." });
      return;
    }

    setNotice({ type: "success", message: "Alert updated." });
    await loadAlerts();
  }

  async function action(alert: AlertItem, actionName: "acknowledge" | "resolve") {
    const response = await fetch(`/api/alerts/${alert.id}/${actionName}`, {
      method: "POST"
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert action failed." });
      return;
    }

    setNotice({ type: "success", message: `Alert ${actionName}d.` });
    await loadAlerts();
  }

  async function deleteAlert(alert: AlertItem) {
    const response = await fetch(`/api/alerts/${alert.id}`, { method: "DELETE" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert could not be deleted." });
      return;
    }

    setNotice({ type: "success", message: "Alert deleted." });
    await loadAlerts();
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Alerts / Management
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Alerts</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
            Create threshold alerts and track incident history against dataset metrics.
          </p>
        </div>
        <button className="btn btn-primary focus-ring" onClick={openCreateAlert} type="button">
          <Plus className="size-4" />
          Create alert
        </button>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Active alerts", stats.active],
          ["Triggered", stats.triggered],
          ["Critical", stats.critical],
          ["Resolved", stats.resolved]
        ].map(([label, value]) => (
          <article className="surface-panel p-5" key={label}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {label}
            </p>
            <p className="mt-3 text-3xl font-semibold">{value}</p>
          </article>
        ))}
      </section>

      <section className="surface-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--border)] p-5 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-lg font-semibold">Alert rules</h2>
          <label className="relative block min-w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input className="premium-input h-10 pl-9 pr-3 text-sm" onChange={(event) => setQuery(event.target.value)} placeholder="Search alerts" value={query} />
          </label>
        </div>
        {filteredAlerts.length === 0 ? (
          <div className="p-5">
            <EmptyState description="Create an alert for one of your dataset metrics." icon={<Bell className="size-5" />} title="No alerts configured" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-4">Alert</th>
                  <th className="px-5 py-4">Dataset</th>
                  <th className="px-5 py-4">Rule</th>
                  <th className="px-5 py-4">Severity</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id}>
                    <td className="px-5 py-4">
                      <Link className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent)]" href={`/app/alerts/${alert.id}`}>
                        {alert.name}
                      </Link>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">Current: {alert.currentValue ?? "Not evaluated"}</p>
                    </td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{alert.dataset?.name ?? alert.datasetName}</td>
                    <td className="px-5 py-4 text-[var(--text-secondary)]">{alert.metric} {alert.condition.toLowerCase().replaceAll("_", " ")} {alert.threshold}</td>
                    <td className="px-5 py-4">{alert.severity}</td>
                    <td className={`px-5 py-4 font-semibold ${statusClass(alert.status)}`}>{alert.status}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => void patchAlert(alert, { enabled: !alert.enabled })} type="button">
                          {alert.enabled ? "Disable" : "Enable"}
                        </button>
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => openEditAlert(alert)} type="button">
                          <Pencil className="size-4" />
                        </button>
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => void action(alert, "acknowledge")} type="button">
                          Ack
                        </button>
                        <button className="btn btn-secondary focus-ring min-h-9 px-3" onClick={() => void action(alert, "resolve")} type="button">
                          Resolve
                        </button>
                        <button className="btn btn-danger focus-ring min-h-9 px-3" onClick={() => void deleteAlert(alert)} type="button">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="surface-panel p-5">
        <h2 className="text-lg font-semibold">Alert history</h2>
        <div className="mt-4 space-y-3">
          {events.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">Everything is quiet.</p>
          ) : (
            events.map((event) => (
              <div className="thin-panel p-3" key={event.id}>
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="size-4 text-[var(--accent)]" />
                  {event.status}
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{event.message}</p>
              </div>
            ))
          )}
        </div>
      </section>

      <Modal
        description="Choose a dataset metric and threshold condition."
        onClose={() => {
          setModalOpen(false);
          setEditingAlert(null);
        }}
        open={modalOpen}
        title={editingAlert ? "Edit alert" : "Create alert"}
      >
        <div className="space-y-3">
          <input className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Alert name" value={form.name} />
          <select className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, datasetId: event.target.value })} value={form.datasetId}>
            {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
          </select>
          <input className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, metric: event.target.value })} placeholder="Metric field, e.g. revenue" value={form.metric} />
          <div className="grid gap-3 sm:grid-cols-3">
            <select className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, condition: event.target.value })} value={form.condition}>
              <option value="GREATER_THAN">Greater than</option>
              <option value="GREATER_THAN_OR_EQUAL">Greater or equal</option>
              <option value="LESS_THAN">Less than</option>
              <option value="LESS_THAN_OR_EQUAL">Less or equal</option>
              <option value="EQUAL">Equal</option>
              <option value="NOT_EQUAL">Not equal</option>
            </select>
            <input className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, threshold: event.target.value })} placeholder="Threshold" type="number" value={form.threshold} />
            <select className="premium-input h-11 px-3" onChange={(event) => setForm({ ...form, severity: event.target.value })} value={form.severity}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <button className="btn btn-primary focus-ring w-full" onClick={() => void saveAlertForm()} type="button">
            {editingAlert ? "Save alert" : "Create alert"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
