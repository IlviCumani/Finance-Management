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

## Creating Transactions

The user does not choose a type directly: the form sends the type of the selected category.

Transaction creation is handled by the `createTransaction` Server Action, which delegates to two specialized helpers based on whether a destination account is specified:

### Non-Transfer Transactions (Income / Expense)

Flow: `createNonTransferTransaction()`

1. Extract form values (name, amount, accountId, categoryId, date, type)
2. Fetch the current balance of the source account
3. Compute the new balance:
   - **Income**: `currentBalance + amount`
   - **Expense**: `currentBalance - amount`
4. Update the account balance in the database
5. Insert the transaction record
6. Revalidate the `/transactions` path

> A `transfer` without a destination account also takes this path, because the action only checks for `toAccountId`, and the form does not require it. The source account is debited and no account is credited.

### Transfer Transactions

Flow: `createTransferTransaction()`

1. Extract form values, including `toAccountId`
2. Fetch both account balances in a single query
3. Compute new balances:
   - **Source**: `currentBalance - amount`
   - **Destination**: `currentBalance + amount`
4. Update source account balance
5. Update destination account balance
6. Insert the transaction record with `transferred_to_account_id` set
7. Revalidate the `/transactions` path

The same amount is debited and credited. There is no currency conversion when the accounts use different currencies.

---

## Deleting Transactions

Deletion reverses the balance effect. The current balances come from the `Transaction` object that the client sends, not from a new database read.

### Non-Transfer Deletion

1. Read the source account's balance from the transaction object
2. Reverse the balance change:
   - **Expense**: `currentBalance + amount`
   - **Any other type**: `currentBalance - amount`
3. Update the account balance
4. Delete the transaction record

### Transfer Deletion

1. Read both account balances from the transaction object
2. Reverse both balance changes:
   - **Source**: `currentBalance + amount`
   - **Destination**: `currentBalance - amount`
3. Update both account balances
4. Delete the transaction record

Transfer deletion requires a destination account. It fails for transfers that have none, including those whose destination account was deleted.

### Subscription Transactions

The table disables the actions menu for `subscription` transactions, so users cannot delete them. `deleteTransaction` itself does not reject them, and its non-transfer path would subtract the amount again instead of returning it. Fix that before enabling the action in the UI.

---

## Data Fetching

The `getTransactions` Server Action:

1. Queries all transactions for the current user, newest first by `created_at`
2. Extracts unique account IDs (source + destination)
3. Batch-fetches all referenced accounts via `getAccountsByIds()`
4. Batch-fetches all referenced categories via `getTransactionCategoriesByIds()`
5. Maps database response to camelCase application types
6. Joins account and category data onto each transaction

This approach minimizes database round-trips while keeping queries scoped to the authenticated user.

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
├── page.tsx                        # Server Component — fetches and renders
├── actions.ts                      # Server Actions — getTransactions, createTransaction, deleteTransaction
├── util/
│   ├── create-helpers.ts           # createNonTransferTransaction, createTransferTransaction
│   └── delete-helpers.ts           # deleteNonTransferTransaction, deleteTransferTransaction
└── _components/
    ├── header/index.tsx            # Page header with create button
    ├── transaction-table/
    │   ├── index.tsx               # TanStack Table wrapper
    │   └── get-columns.tsx         # Column definitions
    └── transactions-form/
        ├── index.tsx               # Create form (React Hook Form)
        └── use-form-schema.ts      # Zod schema with translated messages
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
- Two simultaneous changes to the same account can overwrite each other's balance
