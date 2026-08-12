import { signIn } from "@/auth";
import { ArrowRight, Database, Sparkles } from "lucide-react";
import Link from "next/link";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

const errorMessages: Record<string, string> = {
  CredentialsSignin: "Invalid email or password.",
  "database-unavailable":
    "Database is not available. Start PostgreSQL, then run npm run prisma:migrate."
};

async function loginAction(formData: FormData) {
  "use server";

  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/app"
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?error=CredentialsSignin");
    }

    throw error;
  }
}

async function googleAction() {
  "use server";

  await signIn("google", {
    redirectTo: "/app"
  });
}

async function demoAction() {
  "use server";

  await signIn("demo", {
    redirectTo: "/app"
  });
}

export default async function LoginPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const error = (await searchParams)?.error;
  const googleEnabled =
    Boolean(process.env.GOOGLE_CLIENT_ID) &&
    Boolean(process.env.GOOGLE_CLIENT_SECRET);

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <section className="grid w-full max-w-5xl overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-soft)] lg:grid-cols-[1fr_26rem]">
        <div className="hidden border-r border-[var(--border)] bg-[color-mix(in_srgb,var(--background-soft)_76%,transparent)] p-8 lg:block">
          <Link className="flex items-center gap-3" href="/">
            <span className="grid size-10 place-items-center rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--accent)_36%,transparent)] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-sm font-black text-[var(--accent)]">
              N
            </span>
            <span>
              <span className="block font-semibold">NovaLink</span>
              <span className="block text-xs text-[var(--text-muted)]">Realtime analytics</span>
            </span>
          </Link>
          <div className="mt-20">
            <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--accent)]">
              <Sparkles className="size-3.5" />
              Secure workspace access
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight">
              Resume your analytics command center.
            </h1>
            <p className="mt-4 text-sm leading-6 text-[var(--text-secondary)]">
              Sign in to manage datasets, monitor charts, and keep realtime polling
              views synchronized.
            </p>
          </div>
          <div className="mt-16 rounded-[var(--radius-md)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] p-4">
            <Database className="size-5 text-[var(--accent)]" />
            <p className="mt-3 text-sm font-semibold">Tenant-aware by design</p>
            <p className="mt-2 text-xs leading-5 text-[var(--text-secondary)]">
              User sessions scope datasets and records server-side.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-semibold">Sign in</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Access your NovaLink workspace.
          </p>
        {error ? (
          <p className="mt-4 rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3 py-2 text-sm text-[var(--danger)]">
            {errorMessages[error] ?? "Sign in failed."}
          </p>
        ) : null}
        <form action={loginAction} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-[var(--text-secondary)]">
            Email
            <input
              className="premium-input mt-2 h-11 px-3"
              name="email"
              required
              type="email"
            />
          </label>
          <label className="block text-sm font-semibold text-[var(--text-secondary)]">
            Password
            <input
              className="premium-input mt-2 h-11 px-3"
              minLength={8}
              name="password"
              required
              type="password"
            />
          </label>
          <button
            className="btn btn-primary focus-ring w-full"
            type="submit"
          >
            Sign in
            <ArrowRight className="size-4" />
          </button>
        </form>

        {googleEnabled ? (
          <form action={googleAction} className="mt-3">
            <button
              className="btn btn-secondary focus-ring w-full"
              type="submit"
            >
              Continue with Google
            </button>
          </form>
        ) : null}

        {process.env.NODE_ENV !== "production" ? (
          <form action={demoAction} className="mt-3">
            <button
              className="btn btn-secondary focus-ring w-full"
              type="submit"
            >
              View demo dashboard
            </button>
          </form>
        ) : null}

        <p className="mt-5 text-sm text-[var(--text-secondary)]">
          No account?{" "}
          <Link className="font-semibold text-[var(--accent)]" href="/register">
            Create one
          </Link>
        </p>
        </div>
      </section>
    </main>
  );
}
