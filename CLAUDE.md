# FinSanctuary

Personal finance app: accounts, transactions, recurring transactions, budgets, saving goals and a dashboard.
Next.js 16 App Router, React 19, strict TypeScript, Supabase (Postgres, Auth, RLS), Tailwind v4, shadcn/ui, next-intl.

There is no separate backend. Server Components call the read functions in `lib/supabase/queries/`, and mutations happen in Server Actions. The only API route is the recurring-transactions cron.

`analytics` and the settings pages `profile`, `preferences`, `security` and `notifications` are placeholders that render `UnderDevelopment`.

## Documentation

Read the matching doc before working on an area, and update it in the same change when behavior changes.

| Working on                                                 | Read                     |
| :--------------------------------------------------------- | :----------------------- |
| Structure, Supabase clients, general patterns              | `docs/architecture.md`   |
| Tables, columns, RLS                                       | `docs/database.md`       |
| Server Action signatures, FormData fields, query functions | `docs/api.md`            |
| Login, Google OAuth, sessions, route protection            | `docs/authentication.md` |
| Dashboard figures and charts                               | `docs/dashboard.md`      |
| Accounts, archiving, deletion                              | `docs/accounts.md`       |
| Transactions, transfers, account balances                  | `docs/transactions.md`   |
| Recurring transactions, cron                               | `docs/subscriptions.md`  |
| Budgets, spend computation                                 | `docs/budgets.md`        |
| Saving goals, reserving money                              | `docs/savings.md`        |
| File uploads, storage buckets, signed links                | `docs/storage.md`        |
| Env vars, hosting                                          | `docs/deployment.md`     |

When a doc and the code disagree, the code wins; fix the doc or point out the mismatch. The docs were checked against the code and the live database schema on 2026-12-26.

The docs also record known limitations of the current behavior. When you fix one, remove it from the doc.

For Next.js APIs, use the version-matched docs in `node_modules/next/dist/docs/` rather than memory.

## Skills

Skills are in `.claude/skills/`. Load the matching one before starting:

| Task                                                         | Skill                                                                       |
| :----------------------------------------------------------- | :-------------------------------------------------------------------------- |
| Implementing, fixing, refactoring, testing or designing code | `good-engineering`                                                          |
| New or redesigned pages and UI                               | `design-taste-frontend`                                                     |
| Building an animation or transition                          | `animate`                                                                   |
| Finding where motion would help (proposes only)              | `find-animation-opportunities`                                              |
| Touch, viewport or phone-specific behavior                   | `mobile-native`                                                             |
| Writing or editing docs, README, guides                      | `write-good-docs`                                                           |
| Reviewing motion code                                        | `review-animations` (only the user can start it, with `/review-animations`) |

This project's conventions override a skill's generic advice. `.claude/skills` and `.continue/skills` are symlinks; the real files are in `.agents/skills`. They are third-party (tracked in `skills-lock.json`), so don't edit them unless asked.

## Commands

Use npm.

```bash
npm run dev
npm run typecheck
npm run format:check                   # npm run format to fix
npm run test:ci                        # `npm test` starts watch mode
npx vitest run __tests__/budgets       # one folder or file
npx eslint app components hooks i18n lib types __tests__
npm run build
```

Before calling a code change done, run lint, typecheck, format check and tests. CI also runs the build.

Baseline on 2026-12-26, so you can tell old failures from new ones:

- `npm run lint` fails with 51 errors, all in `.agents/`. The scoped command above has 0 errors, only warnings.
- `npm run typecheck` fails with 2 errors: the legend `className` prop in `components/charts/pie-chart` and `components/charts/radar-chart`.
- Because of these, `npm run quality` stops at lint. Run the checks separately.

Remove entries from this list once they are fixed.

## Git

- Branch from `develop` (named like `ic/<feature>`) and open PRs against `develop`. CI rejects PRs into `main` from any other branch.
- The pre-commit hook only runs Prettier on staged `.ts` and `.tsx` files.

## Where things go

- `app/(app-layout)/<feature>/`: `page.tsx`, `loading.tsx`, `actions.ts` (mutations only), and `_components/<name>/index.tsx`
- `lib/supabase/queries/<entity>.ts`: every read, with the row mapper for that entity (`toAccount`, ...)
- `lib/supabase/mutations/`: writes that must keep several rows consistent, such as a transaction and its balances
- `lib/supabase/storage/`: buckets, object paths, browser uploads, and server-side signed links and removal. Tables store object paths, never URLs
- `lib/supabase/user-db.ts` and `result.ts`: `getUserDb()`, `QueryResult`, `MutationResult`, `toMutationResult()`
- `lib/<domain>/`: pure logic and validation shared by client and server, such as `lib/transaction/balance.ts`
- `types/<entity>/`: `Entity` (camelCase, used by the app) and `Entity_Response` (snake_case, the DB row)
- `components/ui/`: shadcn/ui; `components/form-fields/`; `components/charts/`; `components/table/`
- `__tests__/`: tests, grouped by feature

A new authenticated route also needs its prefix in `PROTECTED_PATH_PREFIXES` (`lib/supabase/middleware.ts`) and an entry in `app/(app-layout)/_components/app-sidebar/get-nav-items.ts`.

## Conventions

### Server Actions and data

`app/(app-layout)/budgets/actions.ts` is the best example to follow.

- Start with `const db = await getUserDb()` and use `db.select`, `db.insert`, `db.update` and `db.remove`. They filter or set `user_id` on top of RLS; don't call `supabase.from()` on a user table directly.
- Keep reads out of `"use server"` files: every export there is callable from the browser. Put them in `lib/supabase/queries/` and return a `QueryResult<T>`.
- Return a `MutationResult` from actions, usually through `toMutationResult(response, PATH)`, which also revalidates. Return `{ error: string }` for expected failures. Don't throw.
- Validate on the server too. Share the Zod schema with the form, as in `lib/budget/budget-category-validation.ts`.
- Map snake_case rows to camelCase before returning them.
- The client is untyped, so declare each read's row type with `.overrideTypes<Row, { merge: false }>()` instead of casting.
- `getUserDb()` uses the `actions.ts` client. `server.ts` is for `requireUser()` and the landing page, `client.ts` for the browser. `admin.ts` bypasses RLS and is for the cron only.
- `listAccounts({ includeArchived })` needs the flag: the accounts page and the dashboard pass `true`, account pickers `false`.

### Money and balances

- `accounts.current_balance` is stored and updated by application code, with no DB triggers or transactions. Create and delete transactions through `insertTransaction` and `deleteTransactionById` in `lib/supabase/mutations/transaction.ts`, and decide balance effects only with `balanceChanges()` in `lib/transaction/balance.ts`.
- `amount` is always positive; `transaction_type` sets the direction. Handle all four: `income`, `expense`, `transfer`, `subscription`.
- `formatCurrency()` drops the sign, so show negatives separately. Its default currency is `ALL` (Albanian lek).
- Budget spend is computed from the current month's `expense` transactions and never stored.

### Database schema

There are no migrations or generated types in the repo; the schema lives in Supabase and is described in `docs/database.md`. For a schema change, give the SQL to the user, update that doc and the types, and don't apply it to the remote database without approval.

### Forms

- Use `useForm` from `@/hooks/use-form`, `zodResolver`, `Controller`, and the fields in `components/form-fields`, inside `FormSheetWrapper`.
- Build the schema in `useMemo` so its messages can be translated.
- Submit `FormData` to the action. Show errors in the sheet and success with a Sonner toast (`position: "top-right"`).
- For destructive actions, `await confirm({...})` from `@/components/ui/confirmer` with translated text; its defaults are English.

### Translations

Never hardcode user-facing text. Every string needs both English and Albanian:

- `i18n/messages/<feature>/<section>/<section>-en.json` and `-sq.json`, with the same keys
- New sections are registered in `<feature>-en.ts` and `<feature>-sq.ts`; new features in `i18n/messages/en.ts` and `sq.ts`
- `useTranslations()` in Client Components, `getTranslations()` on the server

### UI

- Default to Server Components; add `"use client"` only for interactivity.
- Check `components/ui` before building something new. Add shadcn components with the CLI (style `radix-luma`).
- Use the color tokens in `app/globals.css` (`bg-card`, `text-muted-foreground`), not raw colors, and check light and dark mode.
- Use Hugeicons: `<HugeiconsIcon icon={...} />`.
- Data pages need a `loading.tsx` skeleton and an empty state (`components/ui/empty`).
- `toast` works only in Client Components. Some pages call it on the server; don't copy that.
- GSAP, `motion` and three.js are used mainly on the landing page. Keep them out of app pages unless there is a clear need.

### Code style

- Prettier: no semicolons, double quotes, 80 columns. Import with `@/`.
- Existing code writes `Array<T>` and uses named exports for components (Next.js pages and layouts use default exports).

### Tests

Vitest globals and jsdom are configured. Action tests mock `@/lib/supabase/actions`, `@/lib/require-user`, `next/cache` and `next-intl/server`. For new tests, back `createActionClient` with the in-memory `__tests__/helpers/fake-supabase.ts` and assert on the stored rows, as `__tests__/transactions/transactions-actions.test.ts` does. Older tests use hand-written chain mocks, which must provide every builder method the code calls (including `overrideTypes`). Add tests for new actions and for any balance, date or budget logic.

## Secrets

Don't print or commit values from `.env.local`; use `.env.example` for variable names and add new ones there. `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` are server-only and must never get a `NEXT_PUBLIC_` prefix.

## Known bugs

Found by reading the code on 2026-12-26, not reproduced. Don't fix them as a side effect of other work; mention them if they affect the task. Remove each one, here and in the docs, once fixed.

- **Cron with several users:** `process-recurring-transactions/route.ts` fetches subscription categories with `.single()`. When payments are due for two or more users it returns 500 and processes nothing.
- **Cron double charge:** if the balance update or the `next_run_at` update fails after the transaction is inserted, the next run charges again.
- **Transfer without a destination:** neither the form nor `createTransaction` requires `toAccountId`, so the source account is debited and nothing is credited.
- **Partial writes:** `lib/supabase/mutations/transaction.ts` updates balances before inserting or deleting the row, so a failure in between leaves the balance wrong.
- **Account deletion warning:** deleting an account cascades to its transactions and recurring transactions, but the confirmation text doesn't say so.
