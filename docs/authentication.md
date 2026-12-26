# Authentication

This document covers the authentication system, session management, route protection, and user profile handling.

---

## Overview

FinSanctuary uses **Supabase Auth** with two sign-in methods: email/password and **Google OAuth**. Sessions are stored in **cookies** using the `@supabase/ssr` package, with **Next.js Middleware** handling session refresh and route protection on every request.

---

## Authentication Flows

### Registration

1. User submits full name, email, password, and password confirmation
2. Client-side validation runs via Zod schema (password strength, email format)
3. `register` Server Action calls `supabase.auth.signUp()` with email, password, and `full_name` metadata
4. Supabase creates the user; database triggers create the profile row and the default transaction categories (see [database.md](database.md#new-user-triggers))
5. On success, the user is redirected to `/dashboard`

If email confirmation is enabled in Supabase, there is no session until the user confirms, so middleware sends them from `/dashboard` to `/auth/login`. The app does not show a "check your email" message.

### Login

1. User submits email and password
2. Client-side validation via Zod schema
3. `login` Server Action calls `supabase.auth.signInWithPassword()`
4. Supabase returns a session; cookies are set automatically
5. On success, the user is redirected to `/dashboard`

### Google OAuth

The "Continue with Google" button appears on both the login and register pages (`app/auth/_components/card-layout.tsx`).

1. `signInWithGoogle` Server Action calls `supabase.auth.signInWithOAuth()` with `${NEXT_PUBLIC_APP_URL}/auth/callback` as the redirect URL
2. The user is redirected to Google and signs in
3. The browser returns to `/auth/callback` with a `code`
4. The route handler exchanges the code for a session with `supabase.auth.exchangeCodeForSession()`
5. On success, the user is redirected to the `next` query parameter, or to `/dashboard` when it is absent. If the code is missing or the exchange fails, they are redirected to `/auth/login` without an error message

First-time Google users get a profile row from the same trigger, using the name and picture from their Google account. For setup, see [deployment.md](deployment.md#3-configure-auth).

### Logout

1. `logout` Server Action calls `supabase.auth.signOut()`
2. Session cookies are cleared
3. User is redirected to `/auth/login`

---

## Password Requirements

Validated in the browser by the login and registration forms:

| Rule | Regex / Constraint |
|:---|:---|
| Minimum 8 characters | `.min(8)` |
| At least one uppercase letter | `/[A-Z]/` |
| At least one lowercase letter | `/[a-z]/` |
| At least one digit | `/\d/` |
| At least one special character | `/[!@#$%^&*]/` |
| Passwords must match (registration) | `.refine()` comparison |

The Server Actions do not repeat these checks. On the server, only the password policy configured in Supabase Auth applies.

All validation messages are internationalized through the `validation` message namespace.

---

## Session Management

### Cookie-Based Sessions

The `@supabase/ssr` package manages sessions via cookies. Different Supabase client factories handle cookies for each execution context:

| Client | Cookie Access | Context |
|:---|:---|:---|
| `createClient()` in `server.ts` | Read-only cookies | `requireUser()`, landing page |
| `createActionClient()` in `actions.ts` | Read/write cookies | `getUserDb()`, auth actions, OAuth callback |
| `createClient()` in `client.ts` | Browser cookie store | Client Components (not used yet) |

### Middleware Session Refresh

`middleware.ts` runs on every request except Next.js static files, optimized images, the favicon, and common image formats. It calls `updateSession()`:

```
Request → Middleware → Check session → Refresh if needed → Continue
```

The middleware:
1. Creates a Supabase client with cookie read/write access
2. Calls `supabase.auth.getUser()` to verify and refresh the session
3. Writes refreshed session cookies to the response, including redirect responses

> Next.js 16 deprecates the `middleware` file name in favor of `proxy`. The file still works; `node_modules/next/dist/docs/` describes the migration.

---

## Route Protection

Routes are categorized into two groups:

### Guest-Only Paths

Authenticated users are redirected to `/dashboard`:
- `/` (landing page)
- `/auth/login`
- `/auth/register`

### Protected Paths

Unauthenticated users are redirected to `/auth/login`:
- `/dashboard`
- `/transactions`
- `/accounts`
- `/budgets`
- `/savings`
- `/recurring-transactions`
- `/analytics`
- `/settings`

Sub-routes are protected too. A new authenticated route must be added to `PROTECTED_PATH_PREFIXES` in `lib/supabase/middleware.ts`. `/auth/callback` is in neither group.

### Protection Logic

```
if (!user && isProtectedPath)   → redirect to /auth/login
if (user && isGuestOnlyPath)    → redirect to /dashboard
```

### Server-Side Guard

In addition to middleware, the `requireUser()` utility provides an in-code guard:

```typescript
export async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  return user
}
```

Every query and Server Action reaches the database through `getUserDb()` in `lib/supabase/user-db.ts`, which calls `requireUser()` first. Its helpers filter every read, update and delete by `user_id` and set `user_id` on every insert, in addition to RLS. On pages it is wrapped in React `cache()`, so a render authenticates once however many queries it runs.

---

## User Profile

The `profiles` table is linked 1:1 with Supabase Auth users. Profile data is fetched via:

```typescript
export async function getLoggedUserProfile() {
  const db = await getUserDb()
  const { data, error } = await db
    .selectProfile()
    .overrideTypes<Profile_Response, { merge: false }>()

  if (error) {
    throw error
  }

  return { loggedUserDetails: data, user: db.user }
}
```

`getUserDb()` redirects to `/auth/login` when there is no session.

The profile supplies the name and avatar in the sidebar user menu, and the total budget on the budgets page. The Settings > Profile page is a placeholder, so users cannot edit their profile in the app yet.

---

## Security Considerations

| Area | Implementation |
|:---|:---|
| Password hashing | Handled by Supabase Auth |
| Session storage | Cookies with `SameSite=Lax`. They are not `HttpOnly` (the `@supabase/ssr` default), so JavaScript on the page can read them |
| Token refresh | Automatic via middleware on every request |
| Data isolation | Row Level Security on all tables |
| Admin operations | Service Role Key restricted to server-only CRON |
| CRON authorization | Bearer token validation against `CRON_SECRET` |

---

## Auth-Related File Map

```
app/auth/
├── actions.ts               # login, register, logout, signInWithGoogle Server Actions
├── callback/route.ts        # OAuth callback: exchanges the code for a session
├── layout.tsx               # Centered card layout
├── login/page.tsx            # Login form (Client Component)
├── register/page.tsx         # Registration form (Client Component)
└── _components/
    └── card-layout.tsx       # Shared card content + Google button

lib/
├── require-user.ts           # Auth guard utility
└── supabase/
    ├── user-db.ts             # getUserDb: user-scoped database helpers
    ├── middleware.ts          # Session refresh + route protection
    ├── server.ts              # Server Component client
    ├── actions.ts             # Server Action client
    └── client.ts              # Browser client

middleware.ts                  # Next.js middleware entry point
```
