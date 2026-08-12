import { signIn } from "@/auth";
import { prisma } from "@dashboard/db";
import { hash } from "bcryptjs";
import { ArrowRight, Building2, Sparkles } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

const errorMessages: Record<string, string> = {
  "database-unavailable":
    "Database is not available. Start PostgreSQL, then run npm run prisma:migrate.",
  "email-exists": "An account already exists for that email.",
  "invalid-input": "Enter an account name, valid email, and 8+ character password."
};

function normalizeEmail(email: FormDataEntryValue | null) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function accountSlug(value: string) {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${base || "account"}-${Date.now().toString(36)}`;
}

async function registerAction(formData: FormData) {
  "use server";

  const name = String(formData.get("name") ?? "").trim();
  const email = normalizeEmail(formData.get("email"));
  const accountName = String(formData.get("accountName") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || password.length < 8 || !accountName) {
    redirect("/register?error=invalid-input");
  }

  let existingUser: { id: string } | null;

  try {
    existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true }
    });
  } catch (error) {
    console.error("Registration database lookup failed", error);
    redirect("/register?error=database-unavailable");
  }

  if (existingUser) {
    redirect("/register?error=email-exists");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: accountName,
          slug: accountSlug(accountName)
        }
      });

      await tx.user.create({
        data: {
          email,
          name: name || null,
          passwordHash: await hash(password, 12),
          role: "ADMIN",
          tenantId: tenant.id
        }
      });
    });
  } catch (error) {
    console.error("Registration database write failed", error);
    redirect("/register?error=database-unavailable");
  }

  await signIn("credentials", {
    email,
    password,
    redirectTo: "/app"
  });
}

async function demoAction() {
  "use server";

  await signIn("demo", {
    redirectTo: "/app"
  });
}

export default async function RegisterPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const error = (await searchParams)?.error;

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
              Start a workspace
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight">
              Create a tenant-aware analytics workspace.
            </h1>
            <p className="mt-4 text-sm leading-6 text-[var(--text-secondary)]">
              Each account gets scoped users, datasets, records, dashboards, and
              widgets through Prisma.
            </p>
          </div>
          <div className="mt-16 rounded-[var(--radius-md)] border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_70%,transparent)] p-4">
            <Building2 className="size-5 text-[var(--accent)]" />
            <p className="mt-3 text-sm font-semibold">Account model included</p>
            <p className="mt-2 text-xs leading-5 text-[var(--text-secondary)]">
              Registration creates a tenant and admin user together.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-semibold">Create account</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Launch a new NovaLink workspace.
          </p>
        {error ? (
          <p className="mt-4 rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3 py-2 text-sm text-[var(--danger)]">
            {errorMessages[error] ?? "Registration failed."}
          </p>
        ) : null}
        <form action={registerAction} className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-[var(--text-secondary)]">
            Name
            <input
              className="premium-input mt-2 h-11 px-3"
              name="name"
              type="text"
            />
          </label>
          <label className="block text-sm font-semibold text-[var(--text-secondary)]">
            Account name
            <input
              className="premium-input mt-2 h-11 px-3"
              name="accountName"
              required
              type="text"
            />
          </label>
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
            Create account
            <ArrowRight className="size-4" />
          </button>
        </form>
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
          Already have an account?{" "}
          <Link className="font-semibold text-[var(--accent)]" href="/login">
            Sign in
          </Link>
        </p>
        </div>
      </section>
    </main>
  );
}
