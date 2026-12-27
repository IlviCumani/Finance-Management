# Transactions

This document covers the transaction system, including types, balance mechanics, transfer logic, and data table presentation.

---

## Overview

Transactions are the core data entity of FinSanctuary. Every financial event — earning income, spending money, moving funds between accounts, or paying a subscription — is recorded as a transaction. Creating or deleting a transaction updates the associated account balance(s).

Transactions cannot be edited. To correct one, delete it and create it again.

---

## Transaction Types

| Type | Effect on Balance | Description |
|:---|:---|:---|
| `income` | **+** source account | Money received (salary, freelance, gifts) |
| `expense` | **−** source account | Money spent (bills, purchases, services) |
| `transfer` | **−** source, **+** destination | Move money between two accounts |
| `subscription` | **−** source account | Auto-created by CRON for recurring charges |

---

## How Balances Change

`balanceChanges()` in `lib/transaction/balance.ts` is the only code that decides how a transaction moves balances. It follows the table above. Creating a transaction applies its changes, deleting one applies them in reverse, and the dashboard's balance history undoes them for each point of its trend chart. A transfer without a destination only debits the source account.

Both mutations live in `lib/supabase/mutations/transaction.ts` and run through the user-scoped database helper, so every account read and write is filtered by `user_id`. They read the current balances from the database, then add each change to them.

---

## Creating Transactions

The user does not choose a type directly: the form sends the type of the selected category.

`createTransaction(formData)` calls `insertTransaction()`, which:

1. Reads the balances of the affected accounts
2. Updates each balance by its change
3. Inserts the transaction record. `transferred_to_account_id` is set only for a `transfer`; a destination sent with any other type is ignored
4. Lets the action revalidate the `/transactions` path

If an account is missing or belongs to another user, the action returns the translated `accountNotFound` error and writes nothing.

> The form does not require `toAccountId` for a transfer, and the action does not check it either. A transfer without a destination debits the source account and credits nothing.

The same amount is debited and credited. There is no currency conversion when the accounts use different currencies.

---

## Deleting Transactions

`deleteTransaction(id)` takes only the transaction's ID. `deleteTransactionById()` then:

1. Reads the transaction row from the database. If none exists for this user, it returns the translated `transactionNotFound` error
2. Reverses its balance changes against the balances stored in the database
3. Deletes the transaction record

A transfer whose destination is gone, because it never had one or because that account was deleted, re-credits only the source account.

### Subscription Transactions

The table disables the actions menu for `subscription` transactions, so users cannot delete them. The delete action itself handles them: it returns the amount to the account.

---

## Data Fetching

`listTransactions({ from?, to? })` in `lib/supabase/queries/transaction.ts`:

1. Queries the user's transactions, newest first by `created_at` (then `id`). `from` and `to` bound `transaction_date`, both inclusive. PostgREST returns at most 1,000 rows per request (the project's "Max rows" setting) and drops the rest without an error, so the query reads pages of `TRANSACTIONS_PAGE_SIZE` (1,000) rows until a page comes back short. The page size must not exceed that setting
2. Collects the referenced account IDs (source and destination) and category IDs
3. Fetches those accounts and categories in parallel, with `getAccountsByIds()` and `getTransactionCategoriesByIds()`
4. Maps the rows to camelCase `Transaction` objects with the account and category joined on

The transactions page passes the dates from its URL filters, or no range without them. Budgets pass the current month, the dashboard passes only `from` so that future-dated rows are included, and the analytics page passes its range plus the equally long span before it.

---

## Transaction Categories

Each transaction is linked to a category. Categories are typed:

| Category Type | Used By |
|:---|:---|
| `income` | Income transactions |
| `expense` | Expense transactions |
| `transfer` | Transfer transactions |
| `subscription` | Recurring transaction auto-processing |

Users manage `income`, `expense`, and `transfer` categories in **Settings > Transaction Categories**. System-provided categories (`is_system = true`) serve as defaults and cannot be edited or deleted in the UI. A category that is used by a transaction cannot be deleted. See [database.md](database.md#transaction_categories).

---

## Data Table

The transactions page displays a data table built with **TanStack Table**:

- Column definitions in `get-columns.tsx`
- Search across columns, applied with Enter or the search button
- Show or hide columns
- Client-side pagination (10, 20, 50, or 100 rows)
- Delete action with a confirmation dialog
- Color-coded type badges, formatted dates, and "source → destination" for transfers

There is no column sorting. Amounts are shown as plain numbers without a currency.

---

## URL Filters

The transactions page can be opened already filtered, for example from the analytics page's **View all transactions** button. `parseTransactionFilters()` in `lib/transaction/filters.ts` reads these search params and drops invalid values:

| Param | Value | Matches |
|:---|:---|:---|
| `from` | `yyyy-MM-dd` | Transactions on or after the start of that day |
| `to` | `yyyy-MM-dd` | Transactions on or before the end of that day. Reversed dates are swapped |
| `account` | Account id | The source account, or the account a transfer went to |
| `category` | Category id | That category |
| `type` | `income`, `expense`, `transfer` or `subscription` | That type |
| `name` | Text | The whole name, ignoring case and surrounding spaces |

The dates go to `listTransactions`; the page applies the other filters on the server with `matchesTransactionFilters()`. Build links with `transactionsHref(filters)`.

While any filter is set, `ActiveFilters` shows each one as a badge above the table, with a **Clear filters** link back to `/transactions`. The table's search and pagination then work within the filtered rows.

---

## Transaction Form

The transaction form adapts based on the selected type:

- **Income / Expense**: Shows name, amount, category, account, date, description
- **Transfer**: Additionally shows a destination account picker, which excludes the source account

Subscription categories and archived accounts are not offered.

Validation rules:

- `name`, category, and account are required; `description` is optional
- `amount` must be a whole number greater than 0
- The date cannot be in the future

The form uses **React Hook Form** with **Zod**. These rules run only in the browser; the Server Action does not repeat them. All labels and validation messages are internationalized.

---

## File Map

```
app/(app-layout)/transactions/
├── page.tsx                        # Server Component — reads URL filters, fetches and renders
├── actions.ts                      # Server Actions — createTransaction, deleteTransaction
└── _components/
    ├── header/index.tsx            # Page header with create button
    ├── active-filters/index.tsx    # Badges for the URL filters, and Clear filters
    ├── transaction-table/
    │   ├── index.tsx               # TanStack Table wrapper
    │   └── get-columns.tsx         # Column definitions
    └── transactions-form/
        ├── index.tsx               # Create form (React Hook Form)
        └── use-form-schema.ts      # Zod schema with translated messages

lib/transaction/balance.ts          # balanceChanges, reverseBalanceChanges
lib/transaction/classify.ts         # isIncome, isExpense, getPercentageDifference
lib/transaction/filters.ts          # URL filters: parse, match, build links
lib/supabase/mutations/transaction.ts  # insertTransaction, deleteTransactionById
lib/supabase/queries/transaction.ts    # listTransactions
```

---

## Balance Consistency

Account balances are updated **synchronously within the same Server Action** as the transaction mutation. This means:

- No database triggers are used for balance updates
- If a balance update fails, the action returns an error and does not write the transaction
- `revalidatePath("/transactions")` refreshes the transactions page

The steps are separate database calls and are not atomic:

- If the balance update succeeds but the insert or delete fails, the balance stays changed and nothing rolls it back
- In a transfer, one account can be updated without the other
- Making these steps atomic needs a Postgres function called through `rpc()`, which is a schema change
- Two simultaneous changes to the same account can overwrite each other's balance
