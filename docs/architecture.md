# Architecture

This document describes the system architecture, design patterns, and conventions used throughout FinSanctuary.

---

## High-Level Overview

FinSanctuary is a **Next.js 16 App Router** application using **React 19 Server Components** as the default rendering strategy. Data lives in a **Supabase PostgreSQL** database, accessed through the Supabase JS client. There is no separate backend API server — the application uses **Next.js Server Actions** for mutations and **server-side data fetching** for reads. The only route handlers are the CRON endpoint and the OAuth callback.

```
┌─────────────────────────────────────────────────────┐
│                     Browser                         │
│  React 19 Client Components + Server Components     │
│  (Hydrated by Next.js App Router)                   │
└──────────────┬──────────────────────────────────────┘
               │
               │  HTTP / RSC Payload
               │
┌──────────────▼──────────────────────────────────────┐
│              Next.js Middleware                     │
│  ┌───────────────────────────────────────────────┐  │
│  │  Session refresh (Supabase SSR)               │  │
│  │  Route protection (guest vs. authenticated)   │  │
│  └───────────────────────────────────────────────┘  │
└──────────────┬──────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────┐
│              Next.js Server                         │
│                                                     │
│  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │ Server Actions   │  │ Server Components       │  │
│  │ (Mutations)      │  │ (Data Fetching + SSR)   │  │
│  └────────┬────────┘  └──────────┬──────────────┘  │
│           │                      │                  │
│  ┌────────▼──────────────────────▼──────────────┐  │
│  │           Supabase Client Layer              │  │
│  │  user-db.ts → queries/ | mutations/          │  │
│  │  server.ts | actions.ts | admin.ts           │  │
│  └────────────────────┬─────────────────────────┘  │
└───────────────────────┼─────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────┐
│              Supabase Platform                      │
│  ┌──────────┐ ┌───────────┐ ┌───────────────────┐  │
│  │ Postgres │ │   Auth    │ │  Row Level        │  │
│  │ Database │ │  Service  │ │  Security (RLS)   │  │
│  └──────────┘ └───────────┘ └───────────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## Design Principles

### 1. Server-First Rendering

All pages default to **React Server Components**. Client Components are used only when interactivity is required (forms, client-side state, browser APIs). This minimizes JS shipped to the browser.

### 2. Colocation

Each route module colocates its own components, server actions, and utility functions:

```
app/(app-layout)/transactions/
├── page.tsx                  # Server Component (calls the query functions)
├── actions.ts                # Server Actions (mutations only)
└── _components/
    ├── header/
    ├── transaction-table/
    └── transactions-form/
```

### 3. Type Safety Everywhere

The project uses strict TypeScript with dedicated type files in `types/`. Each database entity has two type definitions:

- **Camel-case type** (e.g., `Transaction`) — used in the application layer
- **Snake-case response type** (e.g., `Transaction_Response`) — mirrors database column names

Each query module in `lib/supabase/queries/` exports the mapper for its entity, such as `toAccount()`. The `profiles` row has only `Profile_Response`, because the sidebar and budgets page read it unmapped.

### 4. Separation of Concerns

- **Pages** (`page.tsx`) — call query functions, compose the layout
- **Actions** (`actions.ts`) — Server Actions with the `"use server"` directive, for mutations only. Every function exported from such a file can be called from the browser, so reads stay out of them. The dashboard has no mutations; its figures are computed in `dashboard/dashboard-data.ts`
- **Components** (`_components/`) — UI, forms, and calls to Server Actions
- **User-scoped access** (`lib/supabase/user-db.ts`) — `getUserDb()` authenticates and returns `select`, `insert`, `update` and `remove` helpers that always filter or set `user_id`
- **Queries** (`lib/supabase/queries/`) — every read, one module per entity, each with its row mapper
- **Mutations** (`lib/supabase/mutations/`) — writes that must keep several rows consistent, such as a transaction and its account balances
- **Storage** (`lib/supabase/storage/`) — private buckets: the browser uploads into the user's folder, tables store paths, and the server creates signed links. See [storage.md](storage.md)
- **Domain logic** (`lib/budget/`, `lib/transaction/`) — pure rules shared by several callers: budget validation used by the form and the action, and the balance rule used by transactions and the dashboard
- **Types** (`types/`) — shared type definitions

---

## Route Groups

The application uses Next.js **route groups** to apply different layouts:

| Group           | Layout           | Purpose                                                      |
| :-------------- | :--------------- | :----------------------------------------------------------- |
| `(app-layout)`  | Sidebar + Header | All authenticated pages                                      |
| `auth`          | Centered card    | Login and registration                                       |
| Root `page.tsx` | Root layout only | Landing page; signed-in users are redirected to `/dashboard` |

### Authenticated Layout

The `(app-layout)/layout.tsx` wraps all protected pages with:

- `SidebarProvider` — collapsible sidebar with navigation
- `AppSidebar` — navigation menu with icons (Hugeicons)
- `AppHeader` — sidebar trigger, language selector, theme toggle

Each page renders its own `PageHeader` with the title, description, actions, and optional breadcrumbs.

### Page Status

| Route                                                                                                                   | Status                                                  |
| :---------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------ |
| `/dashboard`, `/transactions`, `/accounts`, `/recurring-transactions`, `/budgets`, `/settings/transaction-categories`   | Implemented                                             |
| `/savings`, `/analytics`, `/settings/profile`, `/settings/preferences`, `/settings/security`, `/settings/notifications` | Placeholder that renders the "under development" screen |

`/settings` has no page of its own; the sidebar entry only expands the sub-menu.

---

## Supabase Client Strategy

Four distinct Supabase clients serve different execution contexts:

| Client      | File                      | Context                                                                                    | Auth                            |
| :---------- | :------------------------ | :----------------------------------------------------------------------------------------- | :------------------------------ |
| **Server**  | `lib/supabase/server.ts`  | `requireUser()` and the landing page                                                       | Cookie-based (read-only)        |
| **Actions** | `lib/supabase/actions.ts` | `getUserDb()` (and through it every query and Server Action), auth actions, OAuth callback | Cookie-based (read/write)       |
| **Admin**   | `lib/supabase/admin.ts`   | CRON / system ops                                                                          | Service Role Key (bypasses RLS) |
| **Browser** | `lib/supabase/client.ts`  | Uploads and removals in `lib/supabase/storage/browser.ts`                                  | Anon Key                        |

The Actions client can both read and write cookies (required for session refresh during mutations). The Admin client uses the `SUPABASE_SERVICE_ROLE_KEY` and is only used by server-side CRON jobs.

Middleware creates its own client in `lib/supabase/middleware.ts`, because it reads and writes cookies on the request and response objects.

---

## Internationalization Architecture

The i18n system uses `next-intl` with:

- **Nested message structure**: `i18n/messages/{feature}/{section}/{section}-{locale}.json`
- **Index files** that combine the sections: `i18n/messages/{feature}/{feature}-{locale}.ts`, then `i18n/messages/{locale}.ts`. Features with a single section skip the feature index
- **Locale persistence** in a `locale` cookie (read by `i18n/request.ts` on every request) and in localStorage. On first load, `LocaleSync` compares the two; if they differ, the localStorage value wins and the cookie is updated
- **Server-side translations** using `getTranslations()` in Server Components and Server Actions
- **Client-side translations** using `useTranslations()` hook

Supported locales: `en` (English, default), `sq` (Albanian).

To add a section, create both locale files with the same keys and register them in both index files.

**Not translated yet:** the "Continue with Google" button and its divider, the breadcrumb labels on Transaction Categories, the default button labels of the confirmation dialog, and month names on dashboard charts.

---

## Component Library

- `components/ui/` — shadcn/ui components (style `radix-luma`, icons from Hugeicons) plus a few custom ones such as `confirmer`, `stat`, and `color-badge`
- `components/charts/` — Recharts wrappers: Line, Area, Bar, Column, Pie, Radar, and Radial. The dashboard uses Line, Bar, and Pie. `matrix-chart` is commented out and not exported
- `components/table/` — TanStack Table wrapper with search, column visibility, pagination, and row actions
- `components/page-status/` — landing page, loading skeletons, and the "under development" screen

### Landing page

`components/page-status/landing-page/` renders Server Components; only the interactive examples are Client Components. Text is in `i18n/messages/landing/`.

- `lib/sample-data.ts` holds one made-up person's figures. Every section uses them, and they apply the app's own rules (`lib/transaction/balance.ts`, `lib/saving-goal/progress.ts`). `__tests__/landing/` checks that the figures agree with each other
- `components/ui/money-note.tsx` draws an account as a banknote divided by purpose. Its pattern is `public/landing/guilloche.svg`; its colors are the `--note-*` tokens in `app/globals.css`
- When a feature ships or the roadmap changes, update the section that describes it and `roadmap-section`

Some `components/ui/` files, such as `carousel`, `drawer`, `resizable`, and `input-otp`, are installed but not used by any page yet.

Reusable form fields in `components/form-fields/` provide consistent form UX:

- `InputFormField` — text input with icon addon support
- `SelectFormField` — dropdown select
- `MultiSelectFormField` — select several options
- `DateFormField` — date picker
- `TextareaFormField` — multiline text
- `SwitchFormField` — toggle switch

---

## State Management

The application relies primarily on:

- **Server Components** for data fetching (no client state needed)
- **React Hook Form** for form state management
- **TanStack Table state** for table search, column visibility, and pagination (kept in memory, not in the URL)
- **React Context** where sibling components share server data (`BudgetCategoriesProvider`)
- **`revalidatePath()`** to refresh the current route's data after mutations

There is no global client-side state library. Server Actions handle all mutations. Each one revalidates its own route only; other routes read fresh data the next time they are requested.

---

## Testing Strategy

Tests live in `__tests__/`, grouped by feature:

| Test Area                  | Examples                                                            |
| :------------------------- | :------------------------------------------------------------------ |
| Server Actions and queries | Accounts, transactions, categories, recurring transactions, budgets |
| Balance rule               | `balanceChanges` for every transaction type                         |
| CRON Logic                 | `computeNextRunAt`, full recurring transaction processing           |
| Budgets                    | Category validation, utilization                                    |
| Utilities                  | `cn`, date formatting, number formatting, text formatting           |
| Config                     | i18n locale validation                                              |
| Types                      | Recurring transaction and budget type definitions                   |

The test stack: **Vitest** (runner) + **Testing Library** (DOM utils) + **jsdom** (browser environment). Supabase, `requireUser`, and `next/cache` are mocked, so tests do not need a database. The transaction tests use `__tests__/helpers/fake-supabase.ts`, an in-memory stand-in for the query builder, so they can check the resulting balances and that another user's rows are refused.

---

## Quality Gates

The `npm run quality` command runs all checks in sequence:

```
ESLint → TypeScript → Prettier → Vitest
```

It stops at the first check that fails.

The pre-commit hook (Husky + lint-staged) only formats staged `.ts` and `.tsx` files; it does not lint, type-check, or run tests. See [deployment.md](deployment.md#cicd) for what CI runs.
