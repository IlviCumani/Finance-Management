# Database

This document describes the Supabase PostgreSQL database schema, table relationships, and security model.

---

## Overview

FinSanctuary uses **Supabase** (managed PostgreSQL) as its sole data store. Tables are scoped per user and protected by **Row Level Security (RLS)** policies.

> **The repository contains no migrations.** The schema lives in the Supabase project. This document describes that schema as inspected on 2026-12-26; when you change the database, update this file and the types in `types/`.

---

## Tables

### `profiles`

User profile information, linked 1:1 to Supabase Auth users.

| Column         | Type                     | Description                                            |
| :------------- | :----------------------- | :----------------------------------------------------- |
| `id`           | `uuid` (PK)              | References `auth.users.id`                             |
| `full_name`    | `text` (nullable)        | User's display name                                    |
| `avatar_url`   | `text` (nullable)        | Profile image URL                                      |
| `total_budget` | `numeric`                | Monthly spending cap for budget tracking (default `0`) |
| `created_at`   | `timestamptz` (nullable) | Record creation timestamp                              |

Rows are created by a trigger when a user signs up; see [New-User Triggers](#new-user-triggers).

---

### `accounts`

Financial accounts (bank accounts, cash wallets, savings).

| Column            | Type          | Description                                                                     |
| :---------------- | :------------ | :------------------------------------------------------------------------------ |
| `id`              | `uuid` (PK)   | Auto-generated                                                                  |
| `user_id`         | `uuid` (FK)   | Owner, references `auth.users.id`                                               |
| `name`            | `text`        | Account display name                                                            |
| `current_balance` | `numeric`     | Running balance, updated by application code (default `0`)                      |
| `currency`        | `text`        | ISO currency code (database default `EUR`; the form offers `EUR`, `ALL`, `USD`) |
| `is_archived`     | `boolean`     | Soft-delete flag (default `false`)                                              |
| `created_at`      | `timestamptz` | Record creation timestamp                                                       |
| `updated_at`      | `timestamptz` | Last update timestamp                                                           |

**Key behaviors:**

- The balance changes when transactions are created or deleted. The balance update and the transaction write are separate statements, not one database transaction
- Archived accounts are hidden from the account pickers but keep their data
- **Deleting an account also deletes its transactions, recurring transactions, and saving goals** (`ON DELETE CASCADE`). Transfers received from other accounts are kept, with `transferred_to_account_id` set to `NULL`

See [accounts.md](accounts.md) for the feature behavior.

---

### `transaction_categories`

Categories for organizing transactions.

| Column       | Type          | Description                                             |
| :----------- | :------------ | :------------------------------------------------------ |
| `id`         | `uuid` (PK)   | Auto-generated                                          |
| `user_id`    | `uuid` (FK)   | Owner                                                   |
| `name`       | `text`        | Category display name                                   |
| `type`       | `text`        | One of: `income`, `expense`, `transfer`, `subscription` |
| `is_system`  | `boolean`     | `true` for system-provided defaults (default `false`)   |
| `created_at` | `timestamptz` | Record creation timestamp                               |
| `updated_at` | `timestamptz` | Last update timestamp                                   |

**Key behaviors:**

- Five system categories are created for every new user: Subscription (`subscription`), Salary (`income`), Food and Transportation (`expense`), and Transfer (`transfer`)
- The UI disables edit and delete for system categories. Neither the Server Actions nor the database enforce this
- Users can create `income`, `expense`, and `transfer` categories. The form does not offer `subscription`, which is reserved for recurring transaction processing
- `(user_id, name, type)` is unique
- A category that is used by a transaction cannot be deleted (`ON DELETE RESTRICT`)

---

### `transactions`

Individual financial transactions.

| Column                      | Type                  | Description                                             |
| :-------------------------- | :-------------------- | :------------------------------------------------------ |
| `id`                        | `uuid` (PK)           | Auto-generated                                          |
| `user_id`                   | `uuid` (FK)           | Owner                                                   |
| `account_id`                | `uuid` (FK)           | Source account                                          |
| `transaction_category_id`   | `uuid` (FK)           | Category reference                                      |
| `transferred_to_account_id` | `uuid` (FK, nullable) | Destination account (transfers only)                    |
| `name`                      | `text`                | Transaction description                                 |
| `description`               | `text` (nullable)     | Optional notes                                          |
| `amount`                    | `numeric`             | Transaction amount (check constraint: greater than 0)   |
| `transaction_date`          | `timestamptz`         | When the transaction occurred                           |
| `transaction_type`          | `text`                | One of: `income`, `expense`, `transfer`, `subscription` |
| `created_at`                | `timestamptz`         | Record creation timestamp                               |
| `updated_at`                | `timestamptz`         | Last update timestamp                                   |

**Key behaviors:**

- **Income**: Adds `amount` to the source account balance
- **Expense**: Subtracts `amount` from the source account balance
- **Transfer**: Subtracts from `account_id`, adds to `transferred_to_account_id`
- **Subscription**: Created by CRON job, subtracts from source account
- Balance updates happen in the Server Action, not via database triggers

---

### `recurring_transactions`

Subscription and recurring payment definitions.

| Column         | Type                     | Description                                                                             |
| :------------- | :----------------------- | :-------------------------------------------------------------------------------------- |
| `id`           | `uuid` (PK)              | Auto-generated                                                                          |
| `user_id`      | `uuid` (FK)              | Owner                                                                                   |
| `account_id`   | `uuid` (FK)              | Account to charge                                                                       |
| `name`         | `text`                   | Subscription name                                                                       |
| `description`  | `text` (nullable)        | Optional notes                                                                          |
| `amount`       | `numeric`                | Recurring charge amount (check constraint: greater than 0)                              |
| `frequency`    | `text`                   | One of: `daily`, `weekly`, `monthly`, `quarterly`, `yearly`                             |
| `next_run_at`  | `timestamptz`            | Next scheduled execution                                                                |
| `last_run_at`  | `timestamptz` (nullable) | Last execution time                                                                     |
| `is_active`    | `boolean`                | Whether the subscription is currently active (default `true`)                           |
| `auto_execute` | `boolean`                | Reserved; no code reads it. The database default is `true`, but the app inserts `false` |
| `created_at`   | `timestamptz`            | Record creation timestamp                                                               |
| `updated_at`   | `timestamptz`            | Last update timestamp                                                                   |

**Key behaviors:**

- The CRON job queries all active recurring transactions where `next_run_at <= now()`
- After processing, `next_run_at` is advanced by the frequency interval
- `last_run_at` records the most recent execution
- `updated_at` does not change on update, because this table has no `updated_at` trigger

---

### `budget_categories`

User-defined budget groups with monthly spending limits.

| Column                     | Type              | Description                                                                              |
| :------------------------- | :---------------- | :--------------------------------------------------------------------------------------- |
| `id`                       | `uuid` (PK)       | Auto-generated                                                                           |
| `user_id`                  | `uuid` (FK)       | Owner                                                                                    |
| `name`                     | `text`            | Budget category display name                                                             |
| `description`              | `text` (nullable) | Short description (default empty)                                                        |
| `budget_limit`             | `numeric`         | Maximum allowed spend for the current month (default `0`)                                |
| `transaction_category_ids` | `jsonb`           | Array of expense category IDs whose transactions count toward this budget (default `[]`) |
| `created_at`               | `timestamptz`     | Record creation timestamp                                                                |
| `updated_at`               | `timestamptz`     | Last update timestamp                                                                    |

**Key behaviors:**

- Monthly spend is **not stored** — it is computed at read time from expense transactions in the current calendar month
- The Server Action rejects an expense category that is already linked to another budget category, and a limit that is not below the user's `profiles.total_budget`
- Because the IDs are stored in a `jsonb` array, there is no foreign key. Deleting a transaction category leaves its ID in the array

See [budgets.md](budgets.md) for spend computation and progress tracking details.

---

### `saving_goals`

Things the user wants to buy, each funded from one account. Money set aside for a goal stays in the account's balance until the goal is purchased.

| Column          | Type                     | Description                                                                             |
| :-------------- | :----------------------- | :-------------------------------------------------------------------------------------- |
| `id`            | `uuid` (PK)              | Auto-generated                                                                          |
| `user_id`       | `uuid` (FK)              | Owner                                                                                   |
| `account_id`    | `uuid` (FK)              | The account the money is set aside from, references `accounts.id` (`ON DELETE CASCADE`) |
| `title`         | `text`                   | What the user is saving for                                                             |
| `description`   | `text` (nullable)        | Optional notes                                                                          |
| `target_amount` | `numeric`                | Greater than 0                                                                          |
| `status`        | `text`                   | `active` (default) or `completed`                                                       |
| `target_date`   | `date` (nullable)        | Optional deadline                                                                       |
| `completed_at`  | `timestamptz` (nullable) | When the goal was marked as purchased                                                   |
| `created_at`    | `timestamptz`            | Record creation timestamp                                                               |
| `updated_at`    | `timestamptz`            | Last update timestamp                                                                   |

**Key behaviors:**

- The amount saved is **not stored**. It is computed from `saving_goal_allocations`
- Marking a goal as purchased sets `status` and `completed_at` and records an `expense` transaction on the account. Only then does the balance go down
- Deleting a goal deletes its allocations. A purchase transaction it recorded is kept
- The insert and update policies also check that `account_id` is one of the user's accounts

---

### `saving_goal_allocations`

An append-only ledger of money set aside for a goal and given back.

| Column           | Type              | Description                                        |
| :--------------- | :---------------- | :------------------------------------------------- |
| `id`             | `uuid` (PK)       | Auto-generated                                     |
| `user_id`        | `uuid` (FK)       | Owner                                              |
| `saving_goal_id` | `uuid` (FK)       | References `saving_goals.id` (`ON DELETE CASCADE`) |
| `amount`         | `numeric`         | Greater than 0                                     |
| `type`           | `text`            | `reserve` (set aside) or `release` (given back)    |
| `note`           | `text` (nullable) | Optional note                                      |
| `created_at`     | `timestamptz`     | Record creation timestamp                          |

**Key behaviors:**

- A goal's saved amount is the sum of its `reserve` rows minus its `release` rows
- Rows are never updated: there is no UPDATE policy
- The INSERT policy only accepts rows for one of the user's **active** goals
- The limits on how much can be reserved or released are checked by the Server Actions, not the database

---

### `saving_goal_images`

Images of a goal. The files are in the private `saving-goal-images` storage bucket; this table stores only their paths. See [storage.md](storage.md).

| Column           | Type            | Description                                                                                         |
| :--------------- | :-------------- | :-------------------------------------------------------------------------------------------------- |
| `id`             | `uuid` (PK)     | Auto-generated                                                                                      |
| `user_id`        | `uuid` (FK)     | Owner                                                                                               |
| `saving_goal_id` | `uuid` (FK)     | References `saving_goals.id` (`ON DELETE CASCADE`)                                                  |
| `storage_path`   | `text` (unique) | Object path, `<user id>/<uuid>.<ext>`. A check constraint requires the first folder to be `user_id` |
| `position`       | `integer`       | Display order, 0 or more. The lowest is the cover                                                   |
| `created_at`     | `timestamptz`   | Record creation timestamp                                                                           |

**Key behaviors:**

- The INSERT policy only accepts rows for one of the user's **active** goals
- Deleting a row, or the goal it belongs to, leaves the file in storage. The Server Actions remove the files themselves
- The limit of 5 images per goal is checked by the Server Actions, not the database

See [savings.md](savings.md) for the rules and the UI.

---

## Storage Buckets

| Bucket               | Public | Limits                                        | Policies                                                                                                         |
| :------------------- | :----- | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `saving-goal-images` | No     | 5 MB; `image/jpeg`, `image/png`, `image/webp` | SELECT, INSERT and DELETE on `storage.objects` only when the first folder of the path is `auth.uid()`. No UPDATE |

See [storage.md](storage.md).

---

## Entity Relationships

```
auth.users
    │
    ├── 1:1 ── profiles
    │
    ├── 1:N ── accounts
    │              │
    │              ├── N:1 ── transactions.account_id
    │              ├── N:1 ── transactions.transferred_to_account_id
    │              ├── N:1 ── recurring_transactions.account_id
    │              └── N:1 ── saving_goals.account_id
    │
    ├── 1:N ── transaction_categories
    │              │
    │              ├── N:1 ── transactions.transaction_category_id
    │              └── N:M ── budget_categories.transaction_category_ids (no foreign key)
    │
    ├── 1:N ── budget_categories
    │
    ├── 1:N ── transactions
    │
    ├── 1:N ── recurring_transactions
    │
    └── 1:N ── saving_goals
                   │
                   ├── 1:N ── saving_goal_allocations
                   └── 1:N ── saving_goal_images
```

Deleting a user in `auth.users` deletes all of their rows.

---

## New-User Triggers

Two triggers on `auth.users` run after a user is created, for both email and Google sign-ups. A new Supabase project needs both: without a profile row the app layout fails to load, and without a `subscription` category the CRON job cannot process recurring transactions.

| Trigger                                         | Function                                  | Effect                                                                                                                        |
| :---------------------------------------------- | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| `on_auth_user_created`                          | `handle_new_user()`                       | Creates the `profiles` row. The name comes from the `full_name` or `name` metadata, the avatar from `avatar_url` or `picture` |
| `create_default_transaction_categories_trigger` | `create_default_transaction_categories()` | Creates the five system categories                                                                                            |

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.create_default_transaction_categories()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  INSERT INTO public.transaction_categories (user_id, name, type, is_system)
  VALUES
    (NEW.id, 'Subscription', 'subscription', true),
    (NEW.id, 'Salary', 'income', true),
    (NEW.id, 'Food', 'expense', true),
    (NEW.id, 'Transportation', 'expense', true),
    (NEW.id, 'Transfer', 'transfer', true);
  RETURN NEW;
END;
$$;

CREATE TRIGGER create_default_transaction_categories_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_default_transaction_categories();
```

Separate `BEFORE UPDATE` triggers maintain `updated_at` on `accounts`, `transaction_categories`, `transactions`, `budget_categories`, and `saving_goals`.

---

## Row Level Security (RLS)

All tables have RLS enabled. Most tables follow this pattern:

```sql
-- Users can only access their own data
CREATE POLICY "Users can view own records"
  ON table_name
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own records"
  ON table_name
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own records"
  ON table_name
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own records"
  ON table_name
  FOR DELETE
  USING (auth.uid() = user_id);
```

Four tables differ:

- `profiles` compares `auth.uid()` with `id` and has only SELECT and UPDATE policies. Rows are created by the trigger, and users cannot delete them
- `saving_goals` INSERT and UPDATE also require `account_id` to be one of the user's accounts
- `saving_goal_allocations` has no UPDATE policy, and its INSERT policy also requires the goal to be one of the user's active goals
- `saving_goal_images` INSERT also requires the goal to be one of the user's active goals

Several Server Actions update or delete by `id` alone, so RLS is what stops them from touching another user's rows. Do not disable it.

The **Admin client** (`SUPABASE_SERVICE_ROLE_KEY`) bypasses RLS for system operations like CRON processing.

---

## Data Mapping Pattern

Database columns use `snake_case` (PostgreSQL convention), while the TypeScript application layer uses `camelCase`. Each entity has two types:

```typescript
// Application layer (camelCase)
type Account = {
  id: string
  userId: string
  name: string
  currentBalance: number
  currency: string
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

// Database response (snake_case)
type Account_Response = {
  id: string
  user_id: string
  name: string
  current_balance: number
  currency: string
  is_archived: boolean
  created_at: string
  updated_at: string
}
```

The query modules in `lib/supabase/queries/` handle the mapping between the two; each exports the mapper for its entity.

---

## Naming Conventions

| Context               | Convention            | Example                         |
| :-------------------- | :-------------------- | :------------------------------ |
| Database columns      | `snake_case`          | `current_balance`               |
| TypeScript properties | `camelCase`           | `currentBalance`                |
| Table names           | `snake_case` plural   | `recurring_transactions`        |
| Type names            | `PascalCase`          | `RecurringTransaction`          |
| Response types        | `PascalCase_Response` | `RecurringTransaction_Response` |
