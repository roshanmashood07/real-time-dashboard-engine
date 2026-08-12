# Real-Time Data Dashboard Engine

Production-oriented foundation for a tenant-aware real-time dashboard platform.

## Structure

```text
apps/
  web/                 Next.js App Router application
packages/
  db/                  Prisma schema, migrations, and shared Prisma client
```

The repository uses npm workspaces so application code and database code can evolve independently while still sharing one install and one lockfile.

## Database Foundation

Prisma is configured in `packages/db/prisma/schema.prisma` with PostgreSQL as the datasource. The generated Prisma client is exported from `packages/db/src/index.ts`.

Core models:

- `User`: account identity, email uniqueness, basic platform role, and ownership relations.
- `Tenant`: account/workspace boundary for users.
- `Account`, `Session`, `VerificationToken`: Auth.js adapter tables for OAuth/database auth compatibility.
- `Dataset`: a logical source of records owned by a user, with source type and optional JSON schema metadata.
- `DataRecord`: timestamped JSONB payloads attached to a dataset, with optional metric and dimension JSONB fields for dashboard queries.
- `Dashboard`: user-owned dashboard metadata with optional JSONB layout.
- `Widget`: dashboard component metadata, visualization type, JSONB config/query/position, and optional dataset binding.
- `Alert` and `AlertEvent`: threshold rules and incident history for dataset metrics.
- `DataSource`: CSV, manual, and REST API source definitions linked to datasets.
- `UserPreference`: per-user display, refresh, and notification preferences.
- `ActivityLog`: auditable dataset, record, source, and alert events.

Migrations live in:

```text
packages/db/prisma/migrations/20260616000000_init/migration.sql
packages/db/prisma/migrations/20260616010000_add_auth_and_tenants/migration.sql
packages/db/prisma/migrations/20260616020000_add_product_features/migration.sql
```

## Authentication

Auth.js is configured in `apps/web/src/auth.ts` with:

- Credentials login backed by `users.passwordHash`.
- Optional Google OAuth when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- JWT sessions enriched with `user.id`, `user.role`, and `user.tenantId`.
- `/app` protection through the Next.js 16 `proxy.ts` convention.

Auth routes are exposed at `/api/auth/[...nextauth]`. Simple pages are available at `/login` and `/register`.

## Data Ingestion

Server-side ingestion is available through authenticated API routes:

- `GET /api/datasets`: list the signed-in user's datasets.
- `POST /api/datasets`: create a dataset.
- `POST /api/datasets/:datasetId/records/upload`: upload a `.csv` file and store each parsed row as a `DataRecord`.
- `POST /api/datasets/:datasetId/records/manual`: store one manually entered JSON record as a `DataRecord`.

CSV and manual records are validated in `apps/web/src/lib/data-ingestion.ts`. Each saved record is normalized into:

- `payload`: normalized flat JSON object.
- `metrics`: numeric fields extracted from the payload.
- `dimensions`: string and boolean fields extracted from the payload.
- `timestamp`: parsed from `timestamp`, `Timestamp`, `createdAt`, or `date` when present; otherwise the current server time.

The simple ingestion UI is available at `/app/data`.

## Dashboard UI

The authenticated dashboard lives at `/app` and fetches all data from API routes:

- `GET /api/dashboard/summary`: KPI totals and dataset list for the selected date range.
- `GET /api/datasets/:datasetId/records`: chart-ready line, bar, and pie data for one dataset.
- `DELETE /api/datasets/:datasetId`: delete a dataset and its records.
- `DELETE /api/datasets/:datasetId/records`: delete records in the selected date range.

Charts are rendered with Recharts. The dashboard includes total records, active datasets, selected dataset records, dataset selection, dataset search, date range filtering, loading skeletons, retryable error states, and delete actions.

Dashboard data is refreshed with client-side polling every 30 seconds. The page updates charts and KPI cards in place without a full page reload; no Redis or WebSocket infrastructure is used.

## Product Routes

- `/app`: KPI dashboard with dataset charts, date filters, search, polling, skeletons, and error states.
- `/app/data`: dataset ingestion workspace for CSV upload and manual JSON record entry.
- `/app/datasets`: dataset directory with search and quick links into detail pages.
- `/app/data/:datasetId`: dataset detail with overview, records, schema, activity log, CSV export, edit, import, and delete actions.
- `/app/explore`: ad hoc Recharts exploration for area, line, bar, and pie charts.
- `/app/alerts`: alert rule management with create, edit, enable/disable, acknowledge, resolve, delete, and history.
- `/app/alerts/:alertId`: alert detail page with current value, configuration, and incident timeline.
- `/app/sources`: data source definitions with create, edit, test, enable/disable, and delete actions.
- `/app/settings`: account, tenant, theme, default dashboard, date range, refresh, and notification preferences.

## Environment

Copy `apps/web/.env.example` to `apps/web/.env.local` and update `DATABASE_URL` for your local PostgreSQL instance. Keep the root `.env.example` as a reference for shared deployment values.

For the default local database URL, start PostgreSQL with Docker:

```bash
npm run db:up
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

If Docker is not installed, start any local PostgreSQL server on port `5432` with:

- user: `postgres`
- password: `postgres`
- database: `dashboard_engine`

When PostgreSQL is not available during local UI review, the login/register pages expose a development-only `View demo dashboard` button. It signs in with an in-memory demo user and serves chart-ready demo data from the existing API routes. This fallback is disabled in production.

## Commands

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

Quality checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
TEST_BASE_URL=http://localhost:3000 npm test
```
