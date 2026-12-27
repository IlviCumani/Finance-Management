# API Reference

This document covers all Server Actions, API routes, and the data access layer.

---

## Overview

FinSanctuary does not have a traditional REST API. Instead, it uses:

- **Next.js Server Actions** (`"use server"`) for mutations only
- **Query functions** in `lib/supabase/queries/` for every read, called directly by Server Components
- **Two route handlers**: the CRON endpoint for recurring transactions and the OAuth callback

Reads are kept out of `"use server"` files because every function exported from one becomes an endpoint the browser can call.

---

## Server Actions

### Auth Actions

**File**: `app/auth/actions.ts`

| Action               | Parameters                                      | Returns                                           | Description                 |
| :------------------- | :---------------------------------------------- | :------------------------------------------------ | :-------------------------- |
| `login(formData)`    | `FormData` with `email`, `password`             | Redirects to `/dashboard`, or `{ error: string }` | Sign in with email/password |
| `register(formData)` | `FormData` with `email`, `password`, `fullName` | Redirects to `/dashboard`, or `{ error: string }` | Create a new account        |
| `signInWithGoogle()` | —                                               | Redirects to Google, or `{ error: string }`       | Start the Google OAuth flow |
| `logout()`           | —                                               | Redirects to `/auth/login`                        | Sign out and clear session  |

---

### Account Actions

**File**: `app/(app-layout)/accounts/actions.ts`

| Action                    | Parameters                                             | Returns          | Description                                                                        |
| :------------------------ | :----------------------------------------------------- | :--------------- | :--------------------------------------------------------------------------------- |
| `createAccount(formData)` | `FormData` with `name`, `currentBalance`, `currency`   | `MutationResult` | Create a new account                                                               |
| `updateAccount(formData)` | `FormData` with `id`, `name`, `currency`, `isArchived` | `MutationResult` | Update account details or archive. The balance cannot be changed                   |
| `deleteAccount(id)`       | `string`                                               | `MutationResult` | Permanently delete an account **with its transactions and recurring transactions** |

See [accounts.md](accounts.md) for archiving and deletion behavior.

---

### Transaction Actions

**File**: `app/(app-layout)/transactions/actions.ts`

| Action                        | Parameters             | Returns          | Description                                                                                |
| :---------------------------- | :--------------------- | :--------------- | :----------------------------------------------------------------------------------------- |
| `createTransaction(formData)` | `FormData` (see below) | `MutationResult` | Create a transaction and apply it to the account balances                                  |
| `deleteTransaction(id)`       | `string`               | `MutationResult` | Delete a transaction and reverse its balance changes, using the row stored in the database |

There is no update action. See [transactions.md](transactions.md) for balance handling.

**`createTransaction` FormData fields:**

| Field                   | Type     | Required      | Description                                                                                                                     |
| :---------------------- | :------- | :------------ | :------------------------------------------------------------------------------------------------------------------------------ |
| `name`                  | `string` | Yes           | Transaction name                                                                                                                |
| `amount`                | `string` | Yes           | Transaction amount, greater than 0                                                                                              |
| `accountId`             | `string` | Yes           | Source account ID                                                                                                               |
| `transactionCategoryId` | `string` | Yes           | Category ID                                                                                                                     |
| `transactionDate`       | `string` | Yes           | ISO date string                                                                                                                 |
| `transactionType`       | `string` | Yes           | `income`, `expense`, or `transfer`, taken from the selected category. `subscription` is written only by the CRON job            |
| `description`           | `string` | No            | Optional notes                                                                                                                  |
| `toAccountId`           | `string` | For transfers | Destination account. Ignored unless `transactionType` is `transfer`. If a transfer has none, only the source account is debited |

The action does not validate these fields; the form does.

---

### Recurring Transaction Actions

**File**: `app/(app-layout)/recurring-transactions/actions.ts`

| Action                                 | Parameters             | Returns          | Description                        |
| :------------------------------------- | :--------------------- | :--------------- | :--------------------------------- |
| `createRecurringTransaction(formData)` | `FormData` (see below) | `MutationResult` | Create a new recurring transaction |
| `updateRecurringTransaction(formData)` | `FormData` (see below) | `MutationResult` | Update a recurring transaction     |
| `deleteRecurringTransaction(id)`       | `string`               | `MutationResult` | Delete a recurring transaction     |

**`createRecurringTransaction` FormData fields:**

| Field         | Type     | Required | Description                                         |
| :------------ | :------- | :------- | :-------------------------------------------------- |
| `name`        | `string` | Yes      | Subscription name                                   |
| `amount`      | `string` | Yes      | Charge amount                                       |
| `frequency`   | `string` | Yes      | `daily`, `weekly`, `monthly`, `quarterly`, `yearly` |
| `accountId`   | `string` | Yes      | Account to charge                                   |
| `paymentDate` | `string` | Yes      | Next payment date (today or later)                  |
| `description` | `string` | No       | Notes (the form requires them)                      |

**`updateRecurringTransaction` additional fields:**

| Field      | Type     | Required | Description              |
| :--------- | :------- | :------- | :----------------------- |
| `id`       | `string` | Yes      | Recurring transaction ID |
| `isActive` | `string` | Yes      | `"true"` or `"false"`    |

---

### Transaction Category Actions

**File**: `app/(app-layout)/settings/transaction-categories/actions.ts`

| Action                                | Parameters                           | Returns          | Description                                                   |
| :------------------------------------ | :----------------------------------- | :--------------- | :------------------------------------------------------------ |
| `createTransactionCategory(formData)` | `FormData` with `name`, `type`       | `MutationResult` | Create a custom category (`income`, `expense`, or `transfer`) |
| `updateTransactionCategory(formData)` | `FormData` with `id`, `name`, `type` | `MutationResult` | Update a category                                             |
| `deleteTransactionCategory(id)`       | `string`                             | `MutationResult` | Delete a category. Fails if a transaction uses it             |

---

### Budget Actions

**File**: `app/(app-layout)/budgets/actions.ts`

| Action                                  | Parameters             | Returns          | Description                        |
| :-------------------------------------- | :--------------------- | :--------------- | :--------------------------------- |
| `createBudgetsCategory(formData)`       | `FormData` (see below) | `MutationResult` | Create a new budget category       |
| `updateBudgetsCategory(formData)`       | `FormData` (see below) | `MutationResult` | Update a budget category           |
| `deleteBudgetsCategory(id)`             | `string`               | `MutationResult` | Delete a budget category           |
| `updateTotalBudget(updatedTotalBudget)` | `number`               | `MutationResult` | Set the profile-level total budget |

**`createBudgetsCategory` / `updateBudgetsCategory` FormData fields:**

| Field                    | Type                  | Required    | Description                                                                |
| :----------------------- | :-------------------- | :---------- | :------------------------------------------------------------------------- |
| `name`                   | `string`              | Yes         | Budget category name                                                       |
| `description`            | `string`              | Yes         | Budget category description                                                |
| `budgetLimit`            | `string`              | Yes         | Monthly limit (whole number greater than 0 and less than the total budget) |
| `transactionCategoryIds` | `string` (repeatable) | Yes         | One or more category IDs that are not linked to another budget category    |
| `id`                     | `string`              | Update only | Budget category ID                                                         |

The create and update actions validate these fields on the server.

See [budgets.md](budgets.md) for spending computation and UI details.

---

### Saving Goal Actions

**File**: `app/(app-layout)/savings/actions.ts`

| Action                             | Parameters                                                     | Returns          | Description                                                                                   |
| :--------------------------------- | :------------------------------------------------------------- | :--------------- | :-------------------------------------------------------------------------------------------- |
| `createSavingGoal(formData)`       | `FormData` (see below)                                         | `MutationResult` | Create a goal, optionally setting a starting amount aside                                     |
| `updateSavingGoal(formData)`       | `FormData` (see below)                                         | `MutationResult` | Update an active goal                                                                         |
| `deleteSavingGoal(id)`             | `string`                                                       | `MutationResult` | Delete a goal with its allocations and images, files included. A purchase it recorded is kept |
| `reserveSavingGoalFunds(formData)` | `goalId`, `amount`, `note`                                     | `MutationResult` | Set money aside for an active goal. The balance doesn't change                                |
| `releaseSavingGoalFunds(formData)` | `goalId`, `amount`, `note`                                     | `MutationResult` | Withdraw money set aside, up to what the goal holds                                           |
| `completeSavingGoal(formData)`     | `goalId`, `amount`, `transactionCategoryId`, `transactionDate` | `MutationResult` | Mark an active goal as purchased and record `amount` as an expense on its account             |

**`createSavingGoal` / `updateSavingGoal` FormData fields:**

| Field           | Type                  | Required    | Description                                                                                                                                                                |
| :-------------- | :-------------------- | :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`         | `string`              | Yes         | What the user is saving for                                                                                                                                                |
| `targetAmount`  | `string`              | Yes         | Whole number greater than 0. On update, not below the amount saved                                                                                                         |
| `accountId`     | `string`              | Yes         | The account the money is set aside from. Can change only while nothing is saved                                                                                            |
| `targetDate`    | `string`              | No          | `yyyy-MM-dd`. On create, not in the past                                                                                                                                   |
| `description`   | `string`              | No          | Notes                                                                                                                                                                      |
| `initialAmount` | `string`              | No          | Create only. Whole number, at most the account's available amount                                                                                                          |
| `imagePaths`    | `string` (repeatable) | No          | The goal's images in display order, at most 5, already uploaded to the user's folder (see [storage.md](storage.md)). On update, the full list: images left out are deleted |
| `id`            | `string`              | Update only | Goal ID                                                                                                                                                                    |

`amount` in the other actions is a whole number greater than 0, `note` is optional, and `transactionDate` is an ISO timestamp that can't be in the future. `transactionCategoryId` must be one of the user's `expense` categories. Every action validates on the server with the schemas in `lib/saving-goal/saving-goal-validation.ts`. `completeSavingGoal` also revalidates `/transactions`, `/accounts` and `/dashboard`.

See [savings.md](savings.md) for the rules and the UI.

---

### Locale Action

**File**: `app/(app-layout)/_components/app-header/locale.ts`

| Action                    | Description                                                                                                              |
| :------------------------ | :----------------------------------------------------------------------------------------------------------------------- |
| `setLocaleCookie(locale)` | Store the preferred locale in the `locale` cookie for one year and revalidate the whole app. Ignores unsupported locales |

---

## Dashboard Data

**File**: `app/(app-layout)/dashboard/dashboard-data.ts`

| Function                | Returns                      | Description                                                                                                                                                   |
| :---------------------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getDashboardData(now)` | `QueryResult<DashboardData>` | Loads accounts, 24 months of transactions, budgets, the total budget and saving goals, then computes the figures of every period (`month`, `quarter`, `year`) |

It is a plain server module called by the dashboard's Server Component, not a Server Action. See [dashboard.md](dashboard.md).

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

Every read lives in `lib/supabase/queries/`, one module per entity, next to the mapper that turns its rows into camelCase types. Each function returns a `QueryResult<T>`: `{ data }` or `{ error }`.

| Function                             | File                       | Returns                       | Description                                                                                                                             |
| :----------------------------------- | :------------------------- | :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `listAccounts({ includeArchived })`  | `account.ts`               | `Array<Account>`              | The user's accounts, newest first. The accounts page and the dashboard pass `true`; account pickers pass `false`                        |
| `getAccountsByIds(ids)`              | `account.ts`               | `Array<Account>`              | Accounts by ID, archived ones included, for joining onto other rows                                                                     |
| `listTransactions({ from?, to? })`   | `transaction.ts`           | `Array<Transaction>`          | Transactions newest first, with accounts and category joined. `from` and `to` are `Date`s bounding `transaction_date`. Reads every page |
| `listTransactionCategories()`        | `transaction-category.ts`  | `Array<TransactionCategory>`  | All categories, newest first                                                                                                            |
| `getTransactionCategoriesByIds(ids)` | `transaction-category.ts`  | `Array<TransactionCategory>`  | Categories by ID, for joining onto transactions                                                                                         |
| `listRecurringTransactions()`        | `recurring-transaction.ts` | `Array<RecurringTransaction>` | Recurring transactions newest first, with their account joined                                                                          |
| `listBudgetCategories()`             | `budget.ts`                | `Array<BudgetCategory>`       | Budget categories newest first, with this month's spend in `amount`                                                                     |
| `listSavingGoals()`                  | `saving-goal.ts`           | `Array<SavingGoal>`           | Saving goals newest first, with their account, allocations (newest first), images with signed links, `savedAmount` and `isUnderfunded`  |
| `getSavingGoalRow(db, id)`           | `saving-goal.ts`           | `SavingGoal_Response \| null` | One goal row, for Server Actions                                                                                                        |
| `getAccountFunds(db, accountId)`     | `saving-goal.ts`           | `AccountFunds \| null`        | An account's balance, currency, and what its active goals have reserved, for checking a reservation                                     |
| `getLoggedUserProfile()`             | `user-profile.ts`          | `{ loggedUserDetails, user }` | The `profiles` row (snake_case, `Profile_Response`) and the auth user. Throws if the row is missing                                     |
| `getTotalBudget()`                   | `user-profile.ts`          | `number`                      | The user's `profiles.total_budget`, `0` when unset. Returns an error instead of throwing                                                |

The `toAccount`, `toTransactionCategory` and `toRecurringTransaction` mappers are exported from the same files.

### Transaction Mutations

**File**: `lib/supabase/mutations/transaction.ts`

| Function                             | Description                                                           |
| :----------------------------------- | :-------------------------------------------------------------------- |
| `insertTransaction(db, transaction)` | Applies the transaction to the account balances, then inserts the row |
| `deleteTransactionById(db, id)`      | Reads the row, reverses its balance changes, then deletes it          |

Both use `balanceChanges()` from `lib/transaction/balance.ts`. See [transactions.md](transactions.md#how-balances-change).

### Saving Goal Mutations

**File**: `lib/supabase/mutations/saving-goal.ts`

| Function                           | Description                                                                                                                                                |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `completeGoal(db, goal, purchase)` | Marks the goal completed only if it is still active, then records the expense with `insertTransaction()`. If recording fails, the goal goes back to active |

**File**: `lib/supabase/mutations/saving-goal-images.ts`

| Function                                        | Description                                                                                                                                         |
| :---------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setGoalImages(db, goalId, paths)`              | Makes `paths` the goal's images in order: checks new paths, deletes left-out rows, updates positions, inserts new rows, then removes left-out files |
| `deleteWithGoalImages(db, goalIds, deleteRows)` | Reads the goals' image paths, runs `deleteRows`, and removes the files if it succeeded. Used by `deleteSavingGoal` and `deleteAccount`              |

### Storage

**Files**: `lib/supabase/storage/`

| Function                                  | Runs in | Description                                                                    |
| :---------------------------------------- | :------ | :----------------------------------------------------------------------------- |
| `uploadToStorage(bucket, ownerId, files)` | Browser | Uploads into the owner's folder and returns the paths in order. All or nothing |
| `removeFromStorage(bucket, paths)`        | Browser | Best-effort removal, for files a failed save didn't use                        |
| `createSignedUrls(db, bucket, paths)`     | Server  | `Map` from path to a one-hour signed link. Missing objects get no entry        |
| `findUnusablePaths(db, bucket, paths)`    | Server  | Paths outside the user's folder or with no uploaded object                     |
| `removeObjects(db, bucket, paths)`        | Server  | Deletes objects from the user's folder                                         |

See [storage.md](storage.md) for the upload flow and how to add a bucket.

---

## User-Scoped Database Access

**File**: `lib/supabase/user-db.ts`

`getUserDb()` authenticates the user and returns helpers that add the owner check to every call:

| Helper                                              | Query it builds                                                                 |
| :-------------------------------------------------- | :------------------------------------------------------------------------------ |
| `select(table, columns?)`                           | `select(columns).eq("user_id", userId)`; chain more filters onto it             |
| `insert(table, values)`                             | `insert({ ...values, user_id: userId })`; `values` can also be an array of rows |
| `update(table, id, values)`                         | `update(values).eq("id", id).eq("user_id", userId)`                             |
| `remove(table, id)`                                 | `delete().eq("id", id).eq("user_id", userId)`                                   |
| `selectProfile(columns?)` / `updateProfile(values)` | The `profiles` row, matched on `id`                                             |

It also exposes `supabase`, `user` and `userId`. The helpers sit on top of RLS; they do not replace it. `getUserDb` is wrapped in React `cache()`, so a page that runs several queries authenticates once. In Server Actions `cache()` has no effect, so actions call it once and pass the result on.

The client is untyped, so each read declares its row type with `.overrideTypes<Row, { merge: false }>()`.

---

## Supabase Client Factory

| Factory                | File                      | Use Case                                                         |
| :--------------------- | :------------------------ | :--------------------------------------------------------------- |
| `createClient()`       | `lib/supabase/server.ts`  | `requireUser()` and the landing page (read-only cookies)         |
| `createActionClient()` | `lib/supabase/actions.ts` | `getUserDb()`, auth actions, OAuth callback (read/write cookies) |
| `createAdminClient()`  | `lib/supabase/admin.ts`   | CRON endpoints (service role key, bypasses RLS)                  |
| `createClient()`       | `lib/supabase/client.ts`  | Client Components (browser cookie store); not used yet           |

---

## Response Pattern

Apart from the auth actions, which redirect on success, Server Actions return a `MutationResult` and queries a `QueryResult<T>`. Both types are in `lib/supabase/result.ts`:

```typescript
type QueryResult<T> = { data: T } | { error: string }
type MutationResult = { success: true } | { error: string }
```

`toMutationResult(response, path)` builds a `MutationResult` from a Supabase write response and calls `revalidatePath(path)` only on success.

Validation errors are translated. Database errors are returned as Supabase reports them, in English.

---

## Data Flow Summary

```
Client Component (form submit)
        │
        ▼
Server Action ("use server")
        │
        ├── getUserDb()  →  Supabase client + signed-in user (redirects without a session)
        │
        ├── Validate the input (budgets, recurring transactions)
        │
        ├── db.insert / db.update / db.remove, or a mutation in lib/supabase/mutations/
        │
        └── toMutationResult()  →  revalidatePath() on success, then { success } or { error }
```
