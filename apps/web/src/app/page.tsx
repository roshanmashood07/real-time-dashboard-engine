import { auth, signIn } from "@/auth";
import { Activity, ArrowRight, Database, Sparkles } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

async function demoAction() {
  "use server";

  await signIn("demo", {
    redirectTo: "/app"
  });
}

export default async function Home() {
  const session = await auth();

  if (session?.user?.id) {
    redirect("/app");
  }

  return (
    <main className="relative min-h-screen overflow-hidden p-6">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-70" />
      <section className="mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-6xl items-center gap-10 lg:grid-cols-[1fr_28rem]">
        <div className="animate-enter">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_72%,transparent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]">
            <Sparkles className="size-3.5" />
            Realtime analytics workspace
          </div>
          <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-tight text-[var(--text-primary)] sm:text-6xl">
            NovaLink Analytics
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            A polished command center for ingesting datasets, monitoring records,
            and exploring operational metrics with live polling.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {process.env.NODE_ENV !== "production" ? (
            <form action={demoAction}>
              <button
                className="btn btn-primary focus-ring w-full sm:w-auto"
                type="submit"
              >
                View demo dashboard
                <ArrowRight className="size-4" />
              </button>
            </form>
          ) : null}
          <Link
            className="btn btn-secondary focus-ring"
            href="/login"
          >
            Sign in
          </Link>
          <Link
            className="btn btn-ghost focus-ring"
            href="/register"
          >
            Create account
          </Link>
        </div>

          <div className="mt-10 grid max-w-xl gap-3 sm:grid-cols-3">
            {[
              { label: "Datasets", value: "Live", icon: <Database className="size-4" /> },
              { label: "Polling", value: "30s", icon: <Activity className="size-4" /> },
              { label: "Charts", value: "3 views", icon: <Sparkles className="size-4" /> }
            ].map((item) => (
              <div className="thin-panel p-4" key={item.label}>
                <div className="text-[var(--accent)]">{item.icon}</div>
                <p className="mt-3 text-sm font-semibold">{item.value}</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{item.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-panel animate-rise p-5">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
            <div>
              <p className="text-sm font-semibold">Activity stream</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Portfolio demo</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--success)_24%,transparent)] px-2.5 py-1 text-xs text-[var(--success)]">
              <span className="pulse-live size-2 rounded-full bg-[var(--success)]" />
              Live
            </span>
          </div>
          <div className="mt-5 space-y-3">
            {[
              ["Revenue Events", "18 records synced"],
              ["Operations Metrics", "12 records synced"],
              ["Growth Funnel", "15 records synced"]
            ].map(([name, value]) => (
              <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface-raised)_70%,transparent)] p-4" key={name}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{name}</p>
                  <p className="text-sm text-[var(--accent)]">{value}</p>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--background-soft)]">
                  <div className="h-full w-2/3 rounded-full bg-[var(--accent)]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
