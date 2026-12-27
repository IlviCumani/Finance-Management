# Deployment

This document covers production deployment, environment configuration, and CI/CD setup.

---

## Overview

FinSanctuary is a Next.js 16 application designed to deploy on **Vercel** (recommended) or any Node.js-capable hosting platform. The backend is fully managed by **Supabase** — no additional server infrastructure is needed.

---

## Prerequisites

- A **Supabase** project with the database schema configured (see [database.md](database.md))
- A hosting platform that supports Next.js (Vercel, Netlify, Railway, self-hosted Node.js)
- Node.js 20.9 or later (required by Next.js 16; CI uses Node.js 22)

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development. The variables are:

### Public Variables (Exposed to Browser)

| Variable | Description |
|:---|:---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public key |
| `NEXT_PUBLIC_SUPABASE_STORAGE_URL` | Supabase storage endpoint. Not read by any code yet |
| `NEXT_PUBLIC_APP_URL` | Application URL without a trailing slash (e.g., `https://app.example.com`). Used to build the Google OAuth redirect URL |
| `NEXT_PUBLIC_LOGO_DEV_KEY` | Publishable logo.dev key, used for subscription logos and the Google logo |
| `NEXT_PUBLIC_LOGDEV_URL` | Logo.dev base URL. Not read by any code; the URL is hardcoded in `lib/utils.ts` |

### Server-Only Variables

| Variable | Description |
|:---|:---|
| `SUPABASE_SERVICE_ROLE_KEY` | Admin-level Supabase key (bypasses RLS) |
| `CRON_SECRET` | Bearer token for CRON endpoint authorization |
| `ALLOWED_DEV_ORIGINS` | Optional, development only, not in `.env.example`. One extra origin allowed to reach the dev server, for example when testing from a phone (`next.config.ts`) |

> **Security note**: Never prefix server-only secrets with `NEXT_PUBLIC_`. The service role key grants full database access and must remain server-side only.

---

## Vercel Deployment (Recommended)

### 1. Connect Repository

1. Push code to a GitHub/GitLab/Bitbucket repository
2. Import the project in [Vercel Dashboard](https://vercel.com/new)
3. Vercel auto-detects Next.js and configures the build

### 2. Configure Environment Variables

Add all variables from `.env.example` in the Vercel project settings under **Settings > Environment Variables**. Set appropriate scopes:

- `NEXT_PUBLIC_*` variables: Production, Preview, Development
- `SUPABASE_SERVICE_ROLE_KEY`: Production only
- `CRON_SECRET`: Production only

### 3. Build Settings

Vercel uses the default Next.js build configuration:

| Setting | Value |
|:---|:---|
| Framework Preset | Next.js |
| Build Command | `next build` |
| Output Directory | `.next` |
| Install Command | `npm install` |

The `postinstall` script runs `patch-package` automatically.

### 4. CRON Job Setup

`vercel.json` already schedules the recurring transaction processor:

```json
{
  "crons": [
    {
      "path": "/api/cron/process-recurring-transactions",
      "schedule": "0 0 * * *"
    }
  ]
}
```

This runs the job once a day at 00:00 UTC. See [subscriptions.md](subscriptions.md#cron-processing-pipeline) for what it does and its current multi-user limitation.

> Note: Vercel Cron sends requests with the `Authorization` header set to `Bearer <CRON_SECRET>` if you configure the `CRON_SECRET` environment variable.

---

## Self-Hosted Deployment

### Build

```bash
npm run build
```

### Start

```bash
npm start
```

The production server starts on port 3000 by default (configure via `PORT` env var).

### CRON Setup

For self-hosted deployments, use a system cron job or external scheduler:

```bash
# Example: run daily at midnight via crontab
0 0 * * * curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-app.com/api/cron/process-recurring-transactions
```

---

## Build & Quality Pipeline

Run the full quality check before deploying:

```bash
npm run quality
```

This executes in order:
1. **ESLint** — Linting
2. **TypeScript** — Type checking (`next typegen && tsc --noEmit`). `next typegen` creates `next-env.d.ts` and the route types first. Both are gitignored, so a fresh checkout such as CI doesn't have them, and without them `tsc` can't resolve image imports like `.jpg`.
3. **Prettier** — Format checking
4. **Vitest** — Test suite

The command stops at the first check that fails.

### CI/CD

Two GitHub Actions workflows live in `.github/workflows/`:

| Workflow | Runs on | What it does |
|:---|:---|:---|
| `ci.yml` | Pushes to `develop`, pull requests into `main` | Format check, lint, type check, tests, and production build on Node.js 22 |
| `branch-guard.yml` | Pull requests into `main` | Fails unless the source branch is `develop` |

Feature branches merge into `develop`, and `develop` merges into `main`. CI does not run on pull requests into `develop`, so run the checks locally before you merge.

The build step needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as repository secrets.

---

## Supabase Production Setup

### 1. Create a Production Project

Create a new Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard) for production (separate from development).

### 2. Apply Database Schema

The repository contains no migrations or SQL schema file. Recreate the schema from an existing project or from [database.md](database.md), which describes the tables, constraints, and RLS policies.

Create the two triggers on `auth.users` as well; [New-User Triggers](database.md#new-user-triggers) has the SQL. They belong to the `auth` schema, so check that they are included if you copy only the `public` schema.

### 3. Configure Auth

In the Supabase Dashboard under **Authentication > Settings**:

- Set **Site URL** to your production URL
- Add `https://YOUR_DOMAIN/auth/callback` to the redirect URLs (and `http://localhost:3000/auth/callback` for local development)
- Enable the **Google** provider with a Google OAuth client ID and secret, or remove the "Continue with Google" button
- Configure email templates if needed
- Enable/disable email confirmation as desired. The app has no "check your email" screen; see [authentication.md](authentication.md#registration)

### 4. Security Checklist

- [ ] RLS enabled on all tables
- [ ] RLS policies restrict each table to its owner (see [database.md](database.md#row-level-security-rls))
- [ ] Service Role Key only used server-side
- [ ] CRON_SECRET is a strong, randomly generated token
- [ ] `NEXT_PUBLIC_*` variables contain no secrets
- [ ] Email confirmation enabled in production (recommended)

---

## Performance Considerations

| Area | Optimization |
|:---|:---|
| Server Components | Pages render on the server by default, reducing client JS |
| Font Loading | Google Fonts are self-hosted through `next/font` |
| Image Optimization | `next/image` with configured remote patterns |
| Loading States | Implemented data pages have a `loading.tsx` skeleton |
| Bundle Size | Client Components are used sparingly (forms, interactive UI) |

