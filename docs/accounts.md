# Accounts

This document covers financial accounts: how they are created and edited, and what archiving or deleting one affects.

---

## Overview

An account represents a place where money is held, such as a bank account, a cash wallet, or savings. Every transaction and recurring transaction belongs to an account. Accounts have no type field; the name is the only description.

| Field            | Description                                        |
| :--------------- | :------------------------------------------------- |
| `name`           | Display name                                       |
| `currentBalance` | Running balance                                    |
| `currency`       | `EUR`, `ALL`, or `USD`                             |
| `isArchived`     | Whether the account is hidden from account pickers |

---

## Creating and Editing

The form requires a name and a currency (`ALL` by default). The opening balance must be a number that is 0 or greater. These rules run in the form only; the Server Actions do not repeat them.

After creation, the balance changes only through transactions. The edit form hides the balance field, and `updateAccount()` ignores it. The balance can become negative, because expenses are not limited to the available amount.

Changing the currency changes only the label. Existing amounts are not converted, and transfers between accounts with different currencies move the same number.

---

## Archiving

Use the switch in the accounts table or the edit form.

| Area                                                       | Effect on an archived account                                                          |
| :--------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| Accounts page                                              | Still listed                                                                           |
| Pickers in the transaction and recurring transaction forms | Hidden                                                                                 |
| Existing transactions                                      | Kept                                                                                   |
| Dashboard totals and charts                                | Still included                                                                         |
| Active recurring transactions                              | **Still charged** by the CRON job. Pause them separately                               |
| Saving goals                                               | Kept, and money can still be set aside. The account is no longer offered for new goals |

---

## Deleting

> **Warning:** Deleting an account permanently deletes its transactions, recurring transactions, and saving goals, including the goals' image files. The confirmation dialog does not mention this. Archive the account instead if you want to keep its history.

The database does this through `ON DELETE CASCADE`. Two effects on other accounts are worth knowing:

- Balances of other accounts do not change, even when the deleted transactions were transfers to them
- Transfers received from other accounts are kept but lose their destination, and those transactions can then no longer be deleted in the app

---

## Accounts Table

The table shows name, balance, currency, archived switch, creation date, and last update. It supports search, column visibility, and pagination. Row actions are edit and delete.

---

## File Map

```
app/(app-layout)/accounts/
├── page.tsx                    # Fetches and renders accounts
├── loading.tsx                 # Loading skeleton
├── actions.ts                  # createAccount, updateAccount, deleteAccount
└── _components/
    ├── header/index.tsx        # Page header with create button
    ├── account-table/          # Table and column definitions
    └── accounts-form/index.tsx # Create/edit form with its Zod schema

lib/supabase/queries/account.ts # listAccounts({ includeArchived }), getAccountsByIds, toAccount
types/account/account-types.ts  # Account and Account_Response
__tests__/accounts/             # Server Action and query tests
```

See [api.md](api.md#account-actions) for the action signatures and [transactions.md](transactions.md) for how balances change.
