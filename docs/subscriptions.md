# Subscriptions & Recurring Transactions

This document covers the recurring transaction system, including scheduling frequencies, the CRON processing pipeline, and the next-run-at computation logic.

---

## Overview

Recurring transactions represent scheduled financial obligations — subscriptions (Netflix, Spotify), regular bills (rent, utilities), or any periodic charge. Users define the subscription with a name, amount, frequency, source account, and next payment date. A CRON job endpoint processes due subscriptions by creating actual transaction records and updating account balances.

---

## Recurring Transaction Properties

| Field | Description |
|:---|:---|
| `name` | Subscription/payment name |
| `description` | Notes (required by the form, optional in the database) |
| `amount` | Charge amount per occurrence |
| `account` | Account to debit |
| `frequency` | Scheduling interval |
| `nextRunAt` | When the next charge is due |
| `lastRunAt` | When the last charge was processed |
| `isActive` | Whether the subscription is currently active |
| `autoExecute` | Reserved; no code reads it and the app always inserts `false` |

---

## Supported Frequencies

| Frequency | Interval | date-fns Function |
|:---|:---|:---|
| `daily` | 1 day | `addDays(base, 1)` |
| `weekly` | 7 days | `addWeeks(base, 1)` |
| `monthly` | 1 calendar month | `addMonths(base, 1)` |
| `quarterly` | 3 calendar months | `addMonths(base, 3)` |
| `yearly` | 1 calendar year | `addYears(base, 1)` |

The `computeNextRunAt()` function advances the `next_run_at` timestamp based on the subscription's frequency after each processing cycle.

---

## User-Facing CRUD

Users manage recurring transactions through Server Actions. The page reads them with `listRecurringTransactions()` from `lib/supabase/queries/recurring-transaction.ts`, which joins each one's account.

| Action | Description |
|:---|:---|
| `createRecurringTransaction()` | Create a new subscription (rejects payment dates before today) |
| `updateRecurringTransaction()` | Update name, description, amount, frequency, account, payment date, or active status |
| `deleteRecurringTransaction()` | Remove a recurring transaction |

### Validation Rules

- **Payment date must be today or later**, compared at `startOfDay` granularity. Both the form and the Server Actions check this
- `name`, `description`, and account are required (form only)
- `amount` must be a whole number greater than 0 (the form checks this; the database only requires a value greater than 0)
- Validation messages are internationalized

### UI Presentation

Recurring transactions are displayed as a **card grid** (not a table), with each card showing:
- Subscription name, description, and a logo from logo.dev (initials when there is no match)
- Amount, frequency, and associated account
- Next payment date and the time remaining
- A switch to activate or pause it
- A delete button with a confirmation dialog

Click the card to open the edit form.

### Pausing and Resuming

The switch calls `updateRecurringTransaction()` with the stored next payment date, so the date rule applies to it too. If the payment date passed while the subscription was paused, turning it back on fails. Edit the payment date first, then use the switch.

---

## CRON Processing Pipeline

### Endpoint

```
GET /api/cron/process-recurring-transactions
```

### Authorization

The endpoint requires a Bearer token matching the `CRON_SECRET` environment variable:

```
Authorization: Bearer <CRON_SECRET>
```

Unauthorized requests receive a `401` response.

### Processing Flow

```
1. Fetch all active recurring transactions where next_run_at <= now
2. If none are due → return { processed: 0, skipped: 0, errors: 0 }
3. Collect unique user IDs from due transactions
4. Fetch the "subscription" category for those users (see the limitation below)
5. Collect unique account IDs and fetch current balances
6. For each due recurring transaction:
   a. Look up the user's subscription category ID
   b. If no category found → skip (increment skipped counter)
   c. Insert a new transaction record:
      - name: "{subscription name} Subscription"
      - type: "subscription"
      - amount: recurring amount
      - date: now
   d. Update account balance: currentBalance - amount
   e. Compute the next run date using computeNextRunAt()
   f. Update the recurring transaction: next_run_at, last_run_at
   g. Increment processed counter
7. Return { processed, skipped, errors }
```

### Known Limitation: Multiple Users

Step 4 uses `.single()`, which returns an error unless exactly one row matches. Every user has one `subscription` category by default, so when subscriptions are due for two or more users in the same run, the endpoint returns `500` and processes nothing. The query must return a list before the job can serve more than one user.

### Error Handling

If a query in steps 1–5 fails, the endpoint returns `500` and processes nothing.

After that, each recurring transaction is processed independently. If one fails:
- The error is logged to the console
- The `errors` counter is incremented
- Processing continues with the remaining transactions

The three writes per subscription (insert the transaction, update the balance, advance `next_run_at`) are not atomic. If a later write fails, the earlier ones remain and `next_run_at` does not move, so the next run charges the subscription again.

A completed run returns a summary:

```json
{
  "processed": 5,
  "skipped": 0,
  "errors": 1
}
```

### Admin Client

The CRON endpoint uses the **Admin client** (`SUPABASE_SERVICE_ROLE_KEY`) which bypasses Row Level Security. This is necessary because the endpoint operates across multiple users' data without an authenticated session.

---

## Next-Run-At Computation

The `computeNextRunAt()` function uses `date-fns` to advance dates:

```typescript
function computeNextRunAt(
  currentNextRunAt: string,
  frequency: RecurringTransactionFrequency
): string {
  const base = new Date(currentNextRunAt)

  switch (frequency) {
    case "daily":    return addDays(base, 1).toISOString()
    case "weekly":   return addWeeks(base, 1).toISOString()
    case "monthly":  return addMonths(base, 1).toISOString()
    case "quarterly": return addMonths(base, 3).toISOString()
    case "yearly":   return addYears(base, 1).toISOString()
  }
}
```

The computation is based on the **previous `next_run_at`** value, not the current time. This preserves the original cadence (e.g., if a monthly subscription is set for the 15th, it stays on the 15th). For dates that do not exist in every month, `date-fns` uses the last day of the shorter month, and later runs continue from that day: the 31st becomes the 28th in February and stays on the 28th.

---

## File Map

```
app/(app-layout)/recurring-transactions/
├── page.tsx                          # Server Component — fetches and renders
├── actions.ts                        # Create, update and delete Server Actions
└── _components/
    ├── header/index.tsx              # Page header with create button
    ├── recurring-transactions-grid/  # Card grid layout
    ├── recurring-transaction-card/   # Individual subscription card
    └── recurring-transaction-form/   # Create/edit form + Zod schema (use-form-schema.ts)

app/api/cron/process-recurring-transactions/
├── route.ts                          # CRON endpoint handler
└── compute-next-run-at.ts            # Date advancement utility

types/recurring-transactions/
└── recurring-transactions-type.ts    # Type definitions + frequency helpers

__tests__/
├── api/cron/
│   ├── process-recurring-transactions.test.ts
│   └── compute-next-run-at.test.ts
└── recurring-transactions/
    └── recurring-transactions-actions.test.ts
```

---

## Scheduling Considerations

- `vercel.json` schedules the job once a day at 00:00 UTC (`0 0 * * *`). A subscription is therefore charged at the first run after its `next_run_at`, not at that exact time
- If the CRON job misses a run, due transactions will be picked up on the next execution (since it queries `next_run_at <= now`)
- Multiple overdue intervals for the same subscription will only create one transaction per CRON run (the next-run-at advances by one interval per execution)
- On other hosts, an external scheduler must call the endpoint; see [deployment.md](deployment.md#self-hosted-deployment)
- The job does not check whether the account is archived, so subscriptions on archived accounts are still charged
