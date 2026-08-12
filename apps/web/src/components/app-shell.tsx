"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  ChevronLeft,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
  Settings,
  Sparkles,
  Sun,
  User,
  X
} from "lucide-react";

type AppShellProps = {
  children: ReactNode;
  user: {
    email?: string | null;
    name?: string | null;
  };
  signOutAction: () => Promise<void>;
};

const navItems = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/data", label: "Data", icon: Database },
  { href: "/app/datasets", label: "Datasets", icon: Activity },
  { href: "/app/explore", label: "Explore", icon: Sparkles },
  { href: "/app/alerts", label: "Alerts", icon: Bell },
  { href: "/app/sources", label: "Sources", icon: Server },
  { href: "/app/settings", label: "Settings", icon: Settings }
];

function getInitials(name?: string | null, email?: string | null) {
  const source = name || email || "Demo User";
  return source
    .split(/[ @._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function AppShell({ children, signOutAction, user }: AppShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const initials = useMemo(
    () => getInitials(user.name, user.email),
    [user.email, user.name]
  );
  const displayName = user.name || user.email?.split("@")[0] || "Demo";

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("novalink-theme");
    const systemLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    const nextTheme = storedTheme === "light" || storedTheme === "dark"
      ? storedTheme
      : systemLight
        ? "light"
        : "dark";

    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem("novalink-theme", nextTheme);
  }

  const sidebar = (
    <aside
      className={`flex h-full flex-col border-r border-[var(--border)] bg-[color-mix(in_srgb,var(--background-soft)_88%,transparent)] transition-all duration-200 ${
        collapsed ? "w-[5.25rem]" : "w-[18rem]"
      }`}
    >
      <div className="flex h-20 items-center gap-3 px-5">
        <Link
          className="focus-ring flex min-w-0 items-center gap-3 rounded-[var(--radius-sm)]"
          href="/app"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--accent)_38%,transparent)] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-sm font-black text-[var(--accent)] shadow-[var(--shadow-glow)]">
            N
          </span>
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                NovaLink
              </span>
              <span className="block truncate text-xs text-[var(--text-muted)]">
                Realtime analytics
              </span>
            </span>
          ) : null}
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/app"
              ? pathname === "/app"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              className={`focus-ring group flex h-11 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-sm font-medium transition ${
                isActive
                  ? "border border-[color-mix(in_srgb,var(--accent)_28%,transparent)] bg-[color-mix(in_srgb,var(--accent)_13%,transparent)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--surface-raised)_72%,transparent)] hover:text-[var(--text-primary)]"
              }`}
              href={item.href}
              key={item.label}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="size-4 shrink-0" />
              {!collapsed ? <span>{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-[var(--border)] p-3">
        <button
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="btn btn-secondary focus-ring w-full"
          onClick={toggleTheme}
          type="button"
        >
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          {!collapsed ? <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span> : null}
        </button>

        <div className="relative">
          <button
            className="focus-ring flex w-full items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_86%,transparent)] p-2 text-left transition hover:border-[var(--border-strong)]"
            onClick={() => setMenuOpen((current) => !current)}
            type="button"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-xs font-bold text-[var(--accent)]">
              {initials}
            </span>
            {!collapsed ? (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                  {displayName}
                </span>
                <span className="block truncate text-xs text-[var(--text-muted)]">
                  {user.email}
                </span>
              </span>
            ) : null}
          </button>

          {menuOpen ? (
            <div className="animate-enter absolute bottom-[calc(100%+0.5rem)] left-0 z-30 w-72 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3 border-b border-[var(--border)] p-3">
                <span className="grid size-10 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-xs font-bold text-[var(--accent)]">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>
                </div>
              </div>
              <button className="btn btn-ghost focus-ring mt-2 w-full justify-start" type="button">
                <User className="size-4" />
                Account settings
              </button>
              <button className="btn btn-ghost focus-ring w-full justify-start" onClick={toggleTheme} type="button">
                {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                Theme
              </button>
              <form action={signOutAction}>
                <button className="btn btn-danger focus-ring mt-2 w-full justify-start" type="submit">
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebar}
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            type="button"
          />
          <div className="animate-enter absolute inset-y-0 left-0">{sidebar}</div>
        </div>
      ) : null}

      <div
        className={`min-h-screen transition-[padding] duration-200 ${
          collapsed ? "lg:pl-[5.25rem]" : "lg:pl-[18rem]"
        }`}
      >
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <button
                aria-label="Open navigation"
                className="btn btn-ghost focus-ring lg:hidden"
                onClick={() => setMobileOpen(true)}
                type="button"
              >
                <Menu className="size-5" />
              </button>
              <button
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="btn btn-ghost focus-ring hidden lg:inline-flex"
                onClick={() => setCollapsed((current) => !current)}
                type="button"
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-5" />
                ) : (
                  <PanelLeftClose className="size-5" />
                )}
              </button>
              <div className="hidden min-w-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] px-3 py-2 text-sm text-[var(--text-muted)] md:flex">
                <Search className="size-4" />
                Search datasets, metrics, sources
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <span className="hidden rounded-full border border-[var(--border)] px-3 py-1.5 sm:inline">
                Production preview
              </span>
              <Link className="btn btn-secondary focus-ring" href="/">
                <ChevronLeft className="size-4" />
                Home
              </Link>
              <button
                aria-label="Close mobile navigation"
                className="btn btn-ghost focus-ring lg:hidden"
                onClick={() => setMobileOpen(false)}
                type="button"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
