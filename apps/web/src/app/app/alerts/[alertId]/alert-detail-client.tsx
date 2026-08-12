"use client";

import { Toast, type ToastNotice } from "@/components/ui-kit";
import { Bell, CheckCircle2, Power, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type AlertDetail = {
  alert: {
    id: string;
    condition: string;
    currentValue?: number | null;
    dataset?: { id: string; name: string };
    datasetName?: string;
    enabled: boolean;
    evaluationWindow: string;
    lastTriggeredAt?: string | null;
    metric: string;
    name: string;
    severity: string;
    status: string;
    threshold: number;
    createdAt: string;
    updatedAt: string;
  };
  events: Array<{
    id: string;
    createdAt: string;
    message: string;
    status: string;
    value?: number | null;
  }>;
};

function formatDate(value?: string | null) {
  return value
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short"
      }).format(new Date(value))
    : "Never";
}

export function AlertDetailClient({ initialData }: { initialData: AlertDetail }) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  async function runAction(action: "acknowledge" | "resolve") {
    const response = await fetch(`/api/alerts/${data.alert.id}/${action}`, {
      method: "POST"
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert action failed." });
      return;
    }

    await refresh();
    setNotice({ type: "success", message: `Alert ${action}d.` });
  }

  async function toggleEnabled() {
    const response = await fetch(`/api/alerts/${data.alert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !data.alert.enabled })
    });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert could not be updated." });
      return;
    }

    setData((current) => ({ ...current, alert: result.alert }));
  }

  async function refresh() {
    const response = await fetch(`/api/alerts/${data.alert.id}`, { cache: "no-store" });
    const result = await response.json();

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Alert could not be loaded." });
      return;
    }

    setData(result);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
      <section className="animate-enter flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            Alerts / Detail
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{data.alert.name}</h1>
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            {data.alert.metric} {data.alert.condition.toLowerCase().replaceAll("_", " ")}{" "}
            {data.alert.threshold} on {data.alert.dataset?.name ?? data.alert.datasetName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary focus-ring" onClick={() => void refresh()} type="button">
            <RefreshCw className="size-4" />
            Refresh
          </button>
          <button className="btn btn-secondary focus-ring" onClick={() => void toggleEnabled()} type="button">
            <Power className="size-4" />
            {data.alert.enabled ? "Disable" : "Enable"}
          </button>
          <button className="btn btn-secondary focus-ring" onClick={() => void runAction("acknowledge")} type="button">
            Acknowledge
          </button>
          <button className="btn btn-primary focus-ring" onClick={() => void runAction("resolve")} type="button">
            Resolve
          </button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {[
          ["Status", data.alert.status],
          ["Severity", data.alert.severity],
          ["Current value", data.alert.currentValue ?? "Not evaluated"],
          ["Last triggered", formatDate(data.alert.lastTriggeredAt)]
        ].map(([label, value]) => (
          <article className="surface-panel p-5" key={label}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              {label}
            </p>
            <p className="mt-3 text-xl font-semibold">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_24rem]">
        <article className="surface-panel p-5">
          <h2 className="text-lg font-semibold">Trigger timeline</h2>
          <div className="mt-5 space-y-4">
            {data.events.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">No alert events yet.</p>
            ) : (
              data.events.map((event) => (
                <div className="thin-panel p-4" key={event.id}>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="size-4 text-[var(--accent)]" />
                    {event.status}
                  </p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">{event.message}</p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    {formatDate(event.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </article>
        <aside className="surface-panel p-5">
          <Bell className="size-6 text-[var(--accent)]" />
          <h2 className="mt-4 text-lg font-semibold">Alert configuration</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Evaluation period</dt>
              <dd>{data.alert.evaluationWindow}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Enabled</dt>
              <dd>{data.alert.enabled ? "Yes" : "No"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Created</dt>
              <dd>{formatDate(data.alert.createdAt)}</dd>
            </div>
          </dl>
        </aside>
      </section>
    </div>
  );
}
