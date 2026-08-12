import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma, type UserRole } from "@dashboard/db";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { compare } from "bcryptjs";

function normalizeEmail(email: unknown) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function buildTenantSlug(email: string) {
  const base = email
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `${base || "account"}-${Date.now().toString(36)}`;
}

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" }
    },
    async authorize(credentials) {
      const email = normalizeEmail(credentials?.email);
      const password = credentials?.password;

      if (!email || typeof password !== "string" || !isNonEmptyString(password)) {
        return null;
      }

      const user = await prisma.user
        .findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            image: true,
            role: true,
            tenantId: true,
            passwordHash: true
          }
        })
        .catch((error) => {
          console.error("Credentials lookup failed", error);
          return null;
        });

      if (!user?.passwordHash) {
        return null;
      }

      const isValidPassword = await compare(password, user.passwordHash);

      if (!isValidPassword) {
        return null;
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        role: user.role,
        tenantId: user.tenantId
      };
    }
  }),
  Credentials({
    id: "demo",
    name: "Demo dashboard",
    credentials: {},
    async authorize() {
      if (process.env.NODE_ENV === "production") {
        return null;
      }

      return {
        id: "demo-user",
        email: "demo@example.com",
        name: "Demo User",
        role: "ADMIN",
        tenantId: "demo-tenant"
      };
    }
  })
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  pages: {
    signIn: "/login"
  },
  providers,
  session: {
    strategy: "jwt"
  },
  secret:
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV === "development"
      ? "development-only-auth-secret-change-before-production"
      : undefined),
  callbacks: {
    async jwt({ token, user }) {
      const userId = user?.id ?? token.sub;

      if (!userId) {
        return token;
      }

      if (userId === "demo-user") {
        token.sub = "demo-user";
        token.role = "ADMIN";
        token.tenantId = "demo-tenant";
        return token;
      }

      const dbUser = await prisma.user
        .findUnique({
          where: { id: userId },
          select: {
            id: true,
            role: true,
            tenantId: true
          }
        })
        .catch((error) => {
          console.error("Session user lookup failed", error);
          return null;
        });

      if (dbUser) {
        token.sub = dbUser.id;
        token.role = dbUser.role;
        token.tenantId = dbUser.tenantId;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = token.role as UserRole | undefined;
        session.user.tenantId =
          typeof token.tenantId === "string" ? token.tenantId : null;
      }

      return session;
    }
  },
  events: {
    async createUser({ user }) {
      if (!user.email) {
        return;
      }

      const existingUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { tenantId: true }
      });

      if (existingUser?.tenantId) {
        return;
      }

      const tenant = await prisma.tenant.create({
        data: {
          name: user.name ? `${user.name}'s Account` : "Personal Account",
          slug: buildTenantSlug(user.email)
        }
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          tenantId: tenant.id,
          role: "ADMIN"
        }
      });
    }
  }
} satisfies NextAuthConfig);
