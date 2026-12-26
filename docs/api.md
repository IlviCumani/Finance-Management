# API Reference

This document covers all Server Actions, API routes, and the data access layer.

---

## Overview

FinSanctuary does not have a traditional REST API. Instead, it uses:

- **Next.js Server Actions** (`"use server"`) for mutations and most route-level reads
- **Two route handlers**: the CRON endpoint for recurring transactions and the OAuth callback
- **Reusable query functions** in `lib/supabase/queries/` for cross-module reads

---

## Server Actions

### Auth Actions

**File**: `app/auth/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `login(formData)` | `FormData` with `email`, `password` | Redirects to `/dashboard`, or `{ error: string }` | Sign in with email/password |
| `register(formData)` | `FormData` with `email`, `password`, `fullName` | Redirects to `/dashboard`, or `{ error: string }` | Create a new account |
| `signInWithGoogle()` | — | Redirects to Google, or `{ error: string }` | Start the Google OAuth flow |
| `logout()` | — | Redirects to `/auth/login` | Sign out and clear session |

---

### Account Actions

**File**: `app/(app-layout)/accounts/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getAccounts()` | — | `{ data?: Array<Account>, error?: string }` | Fetch all accounts, **including archived ones** |
| `createAccount(formData)` | `FormData` with `name`, `currentBalance`, `currency` | `{ success?: boolean, error?: string }` | Create a new account |
| `updateAccount(formData)` | `FormData` with `id`, `name`, `currency`, `isArchived` | `{ success?: boolean, error?: string }` | Update account details or archive. The balance cannot be changed |
| `deleteAccount(id)` | `string` | `{ success?: boolean, error?: string }` | Permanently delete an account **with its transactions and recurring transactions** |

See [accounts.md](accounts.md) for archiving and deletion behavior.

---

### Transaction Actions

**File**: `app/(app-layout)/transactions/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getTransactions()` | — | `{ data?: Array<Transaction>, error?: string }` | Fetch all transactions with joined account and category data |
| `createTransaction(formData)` | `FormData` (see below) | `{ success?: boolean, error?: string }` | Create a transaction (delegates to transfer or non-transfer helper) |
| `deleteTransaction(transaction)` | `Transaction` object | `{ success?: boolean, error?: string }` | Delete a transaction and reverse balance changes |

There is no update action. See [transactions.md](transactions.md) for balance handling.

**`createTransaction` FormData fields:**

| Field | Type | Required | Description |
|:---|:---|:---|:---|
| `name` | `string` | Yes | Transaction name |
| `amount` | `string` | Yes | Transaction amount, greater than 0 |
| `accountId` | `string` | Yes | Source account ID |
| `transactionCategoryId` | `string` | Yes | Category ID |
| `transactionDate` | `string` | Yes | ISO date string |
| `transactionType` | `string` | Yes | `income`, `expense`, or `transfer`, taken from the selected category. `subscription` is written only by the CRON job |
| `description` | `string` | No | Optional notes |
| `toAccountId` | `string` | For transfers | Destination account (triggers transfer flow). If it is missing, a transfer only debits the source account |

The action does not validate these fields; the form does.

---

### Recurring Transaction Actions

**File**: `app/(app-layout)/recurring-transactions/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getRecurringTransactions()` | — | `{ data?: Array<RecurringTransaction>, error?: string }` | Fetch all recurring transactions with joined account data |
| `createRecurringTransaction(formData)` | `FormData` (see below) | `{ success?: boolean, error?: string }` | Create a new recurring transaction |
| `updateRecurringTransaction(formData)` | `FormData` (see below) | `{ success?: boolean, error?: string }` | Update a recurring transaction |
| `deleteRecurringTransaction(id)` | `string` | `{ success?: boolean, error?: string }` | Delete a recurring transaction |

**`createRecurringTransaction` FormData fields:**

| Field | Type | Required | Description |
|:---|:---|:---|:---|
| `name` | `string` | Yes | Subscription name |
| `amount` | `string` | Yes | Charge amount |
| `frequency` | `string` | Yes | `daily`, `weekly`, `monthly`, `quarterly`, `yearly` |
| `accountId` | `string` | Yes | Account to charge |
| `paymentDate` | `string` | Yes | Next payment date (today or later) |
| `description` | `string` | No | Notes (the form requires them) |

**`updateRecurringTransaction` additional fields:**

| Field | Type | Required | Description |
|:---|:---|:---|:---|
| `id` | `string` | Yes | Recurring transaction ID |
| `isActive` | `string` | Yes | `"true"` or `"false"` |

---

### Transaction Category Actions

**File**: `app/(app-layout)/settings/transaction-categories/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getTransactionCategories()` | — | `{ data?: Array<TransactionCategory>, error?: string }` | Fetch all categories for the user |
| `createTransactionCategory(formData)` | `FormData` with `name`, `type` | `{ success?: boolean, error?: string }` | Create a custom category (`income`, `expense`, or `transfer`) |
| `updateTransactionCategory(formData)` | `FormData` with `id`, `name`, `type` | `{ success?: boolean, error?: string }` | Update a category |
| `deleteTransactionCategory(id)` | `string` | `{ success?: boolean, error?: string }` | Delete a category. Fails if a transaction uses it |

---

### Budget Actions

**File**: `app/(app-layout)/budgets/actions.ts`

| Action | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getBudgetsCategories()` | — | `{ data?: Array<BudgetCategory>, error?: string }` | Fetch budget categories with computed monthly spend |
| `createBudgetsCategory(formData)` | `FormData` (see below) | `{ success?: boolean, error?: string }` | Create a new budget category |
| `updateBudgetsCategory(formData)` | `FormData` (see below) | `{ success?: boolean, error?: string }` | Update a budget category |
| `deleteBudgetsCategory(id)` | `string` | `{ success?: boolean, error?: string }` | Delete a budget category |
| `updateTotalBudget(updatedTotalBudget)` | `number` | `{ success?: boolean, error?: string }` | Set the profile-level total budget |

**`createBudgetsCategory` / `updateBudgetsCategory` FormData fields:**

| Field | Type | Required | Description |
|:---|:---|:---|:---|
| `name` | `string` | Yes | Budget category name |
| `description` | `string` | Yes | Budget category description |
| `budgetLimit` | `string` | Yes | Monthly limit (whole number greater than 0 and less than the total budget) |
| `transactionCategoryIds` | `string` (repeatable) | Yes | One or more category IDs that are not linked to another budget category |
| `id` | `string` | Update only | Budget category ID |

The create and update actions validate these fields on the server.

See [budgets.md](budgets.md) for spending computation and UI details.

---

### Locale Action

**File**: `app/(app-layout)/_components/app-header/locale.ts`

| Action | Description |
|:---|:---|
| `setLocaleCookie(locale)` | Store the preferred locale in the `locale` cookie for one year and revalidate the whole app. Ignores unsupported locales |

---

## Dashboard Data

**File**: `app/(app-layout)/dashboard/actions.ts`

| Function | Returns | Description |
|:---|:---|:---|
| `getDashboardData()` | Totals, chart data, and this month's subscriptions | Loads accounts and six months of transactions, then computes every dashboard figure |

This file has no `"use server"` directive. It is a server-side function called by the dashboard's Server Component, not a Server Action. See [dashboard.md](dashboard.md).

---

## Route Handlers

### OAuth Callback

```
GET /auth/callback?code=<code>&next=<path>
```

**File**: `app/auth/callback/route.ts`

Exchanges the OAuth `code` for a session, then redirects to `next` (default `/dashboard`). Redirects to `/auth/login` if the code is missing or invalid.

### Process Recurring Transactions (CRON)

```
GET /api/cron/process-recurring-transactions
```

**Authorization**: `Authorization: Bearer <CRON_SECRET>`

**Response (200)**:
```json
{
  "processed": 5,
  "skipped": 0,
  "errors": 1
}
```

**Response (401)**:
```json
{
  "error": "Unauthorized"
}
```

**Response (500)**:
```json
{
  "error": "Database error message"
}
```

The endpoint currently returns `500` when subscriptions are due for more than one user.

See [subscriptions.md](subscriptions.md) for the full processing pipeline.

---

## Query Layer

Reusable query functions in `lib/supabase/queries/` are used by multiple modules:

### Account Queries

**File**: `lib/supabase/queries/account.ts`

| Function | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getAccounts()` | — | `{ data?: Array<Account>, error?: string }` | Fetch all non-archived accounts |
| `getAccountById(id)` | `string` | `{ data?: Account, error?: string }` | Fetch a single account |
| `getAccountsByIds(ids)` | `Array<string>` | `{ data?: Array<Account>, error?: string }` | Batch fetch accounts by IDs, including archived ones |
| `getActiveAndInactiveAccounts()` | — | `{ data?: Array<Account>, error?: string }` | Fetch all accounts, including archived ones (used by the dashboard) |

`getAccounts()` here and `getAccounts()` in `accounts/actions.ts` share a name but differ: this one excludes archived accounts and is used for account pickers.

### Transaction and Category Queries

**File**: `lib/supabase/queries/transaction.ts`

| Function | Parameters | Returns | Description |
|:---|:---|:---|:---|
| `getTransactionCategories()` | — | `{ data?: Array<TransactionCategory>, error?: string }` | Fetch all categories |
| `getTransactionCategoryById(id)` | `string` | `{ data?: TransactionCategory, error?: string }` | Fetch a single category |
| `getTransactionCategoriesByIds(ids)` | `Array<string>` | `{ data?: Array<TransactionCategory>, error?: string }` | Batch fetch categories |
| `getTransactionsByDateRange(startDate, endDate)` | `string`, `string` | `{ data?: Array<Transaction>, error?: string }` | Fetch transactions within a date range (used by budgets and the dashboard) |
| `mapTransactions(rows)` | `Array<Transaction_Response>` | `{ data?: Array<Transaction>, error?: string }` | Convert database rows to `Transaction` objects with joined accounts and categories |

### User Profile Query

**File**: `lib/supabase/queries/user-profile.ts`

| Function | Returns | Description |
|:---|:---|:---|
| `getLoggedUserProfile()` | `{ loggedUserDetails, user }` | Fetch the signed-in user's `profiles` row and auth user. `loggedUserDetails` keeps the snake_case column names. Redirects to `/auth/login` without a session |

---

## Supabase Client Factory

| Factory | File | Use Case |
|:---|:---|:---|
| `createClient()` | `lib/supabase/server.ts` | `requireUser()` and the landing page (read-only cookies) |
| `createActionClient()` | `lib/supabase/actions.ts` | Server Actions, query functions, OAuth callback (read/write cookies) |
| `createAdminClient()` | `lib/supabase/admin.ts` | CRON endpoints (service role key, bypasses RLS) |
| `createClient()` | `lib/supabase/client.ts` | Client Components (browser cookie store); not used yet |

---

## Response Pattern

Apart from the auth actions, which redirect on success, Server Actions follow this pattern:

```typescript
// Success (read)
{ data: Array<T> }

// Success (mutation)
{ success: true }

// Error
{ error: "Error message" }
```

Validation errors are translated. Database errors are returned as Supabase reports them, in English; the translated text is only a fallback for an empty message.

---

## Data Flow Summary

```
Client Component (form submit)
        │
        ▼
Server Action ("use server")
        │
        ├── createActionClient()  →  Supabase with user session
        │
        ├── requireUser()  →  Auth check (most actions; the rest rely on RLS)
        │
        ├── Database mutation (insert/update/delete)
        │
        ├── revalidatePath()  →  Refresh the action's own route
        │
        └── Return { success } or { error }
```
