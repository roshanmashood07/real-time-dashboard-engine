"use client";

import { Toast, type ToastNotice } from "@/components/ui-kit";
import { Shield, SlidersHorizontal, User } from "lucide-react";
import { useEffect, useState } from "react";

type Preferences = {
  alertNotifications: boolean;
  compactTables: boolean;
  defaultDashboard: string;
  defaultDateRange: string;
  emailNotifications: boolean;
  refreshIntervalSec: number;
  theme: string;
};

type SettingsPayload = {
  preferences: Preferences;
  user: {
    email?: string | null;
    name?: string | null;
  };
};

export function SettingsClient({ initialData }: { initialData: SettingsPayload }) {
  const [preferences, setPreferences] = useState(initialData.preferences);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme === "light" ? "light" : "dark";
    window.localStorage.setItem("novalink-theme", preferences.theme);
  }, [preferences.theme]);

  async function save() {
    setSaving(true);
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preferences)
    });
    const result = await response.json();
    setSaving(false);

    if (!response.ok) {
      setNotice({ type: "error", message: result.error ?? "Settings could not be saved." });
      return;
    }

    setPreferences(result.preferences);
    setNotice({ type: "success", message: "Settings saved." });
  }

  return (
    <div className="space-y-6">
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
      <section className="animate-enter">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Workspace / Settings
        </p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">Settings</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--text-secondary)]">
          Manage account preferences, data display defaults, notifications, and
          security settings.
        </p>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-5">
          <article className="surface-panel p-5">
            <div className="flex items-center gap-3">
              <User className="size-5 text-[var(--accent)]" />
              <h2 className="text-lg font-semibold">Account</h2>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Name
                <input className="premium-input mt-2 h-11 px-3" disabled value={initialData.user.name ?? "Not set"} />
              </label>
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Email
                <input className="premium-input mt-2 h-11 px-3" disabled value={initialData.user.email ?? "Not set"} />
              </label>
            </div>
          </article>

          <article className="surface-panel p-5">
            <div className="flex items-center gap-3">
              <SlidersHorizontal className="size-5 text-[var(--accent)]" />
              <h2 className="text-lg font-semibold">Preferences</h2>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Theme
                <select className="premium-input mt-2 h-11 px-3" onChange={(event) => setPreferences({ ...preferences, theme: event.target.value })} value={preferences.theme}>
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Refresh interval
                <input className="premium-input mt-2 h-11 px-3" min={10} max={300} onChange={(event) => setPreferences({ ...preferences, refreshIntervalSec: Number(event.target.value) })} type="number" value={preferences.refreshIntervalSec} />
              </label>
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Default dashboard
                <select className="premium-input mt-2 h-11 px-3" onChange={(event) => setPreferences({ ...preferences, defaultDashboard: event.target.value })} value={preferences.defaultDashboard}>
                  <option value="overview">Overview</option>
                  <option value="datasets">Datasets</option>
                  <option value="alerts">Alerts</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-[var(--text-secondary)]">
                Default date range
                <select className="premium-input mt-2 h-11 px-3" onChange={(event) => setPreferences({ ...preferences, defaultDateRange: event.target.value })} value={preferences.defaultDateRange}>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                </select>
              </label>
            </div>
          </article>

          <article className="surface-panel p-5">
            <h2 className="text-lg font-semibold">Notifications</h2>
            <div className="mt-5 space-y-4">
              <label className="flex items-center justify-between gap-4 rounded-[var(--radius-sm)] border border-[var(--border)] p-4">
                <span>
                  <span className="block text-sm font-semibold">Alert notifications</span>
                  <span className="mt-1 block text-xs text-[var(--text-secondary)]">Show in-app alert state changes.</span>
                </span>
                <input checked={preferences.alertNotifications} className="size-4 accent-[var(--accent)]" onChange={(event) => setPreferences({ ...preferences, alertNotifications: event.target.checked })} type="checkbox" />
              </label>
              <label className="flex items-center justify-between gap-4 rounded-[var(--radius-sm)] border border-[var(--border)] p-4">
                <span>
                  <span className="block text-sm font-semibold">Email notifications</span>
                  <span className="mt-1 block text-xs text-[var(--text-secondary)]">Configuration required; no email provider is connected.</span>
                </span>
                <input checked={preferences.emailNotifications} className="size-4 accent-[var(--accent)]" onChange={(event) => setPreferences({ ...preferences, emailNotifications: event.target.checked })} type="checkbox" />
              </label>
            </div>
          </article>

          <button className="btn btn-primary focus-ring" disabled={saving} onClick={() => void save()} type="button">
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>

        <aside className="space-y-5">
          <article className="surface-panel p-5">
            <Shield className="size-6 text-[var(--accent)]" />
            <h2 className="mt-4 text-lg font-semibold">Security</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">
              Password change and session management require a dedicated account
              security flow. Current sessions are handled by Auth.js JWT sessions.
            </p>
          </article>
          <article className="surface-panel border-[color-mix(in_srgb,var(--danger)_24%,transparent)] p-5">
            <h2 className="text-lg font-semibold text-[var(--danger)]">Danger zone</h2>
            <p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">
              Account deletion is intentionally unavailable in this MVP until
              retention, audit, and confirmation policy are finalized.
            </p>
          </article>
        </aside>
      </section>
    </div>
  );
}
