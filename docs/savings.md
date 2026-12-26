# Savings

This document covers saving goals: things the user wants to buy, the money set aside for them, and what happens when a goal is purchased.

---

## Overview

A saving goal has a target amount and is funded from **one account**. The user sets money aside for it over time. **Setting money aside does not change the account's balance.** It only lowers the account's _available_ amount, so the same money can't be set aside twice. The balance goes down only when the user marks the goal as purchased, which records the price as an `expense` transaction.

| Field           | Description                                                             |
| :-------------- | :---------------------------------------------------------------------- |
| `title`         | What the user is saving for                                             |
| `description`   | Optional notes                                                          |
| `targetAmount`  | The amount to save, a whole number                                      |
| `accountId`     | The account the money is set aside from                                 |
| `targetDate`    | Optional deadline (`yyyy-MM-dd`)                                        |
| `status`        | `active` or `completed` (purchased)                                     |
| `savedAmount`   | Computed: reserved minus released. Never stored                         |
| `isUnderfunded` | Computed: see [Underfunded goals](#underfunded-goals)                   |
| `images`        | Up to 5 images, in order; the first is the cover. See [Images](#images) |

---

## Setting Money Aside

Each change is a row in `saving_goal_allocations`: `reserve` to set money aside, `release` to give it back. A goal's saved amount is the sum of its `reserve` rows minus its `release` rows.

| Term                   | Meaning                                                      |
| :--------------------- | :----------------------------------------------------------- |
| Reserved on an account | The total saved by the account's **active** goals            |
| Available              | The account's `current_balance` minus what is reserved on it |

The Server Actions enforce these rules:

| Action                        | Rule                                                                                                              |
| :---------------------------- | :---------------------------------------------------------------------------------------------------------------- |
| Add money                     | At most the account's available amount, and at most what the goal still needs                                     |
| Withdraw                      | At most what the goal holds                                                                                       |
| Starting amount when creating | Same as adding money                                                                                              |
| Edit                          | Only active goals. The target can't go below the amount saved. The account can change only while nothing is saved |
| Create                        | The target date can't be in the past. Editing keeps any date, so an overdue goal stays editable                   |

Amounts are whole numbers, like transaction amounts. The rules live in `lib/saving-goal/saving-goal-validation.ts`, and the forms use the same schemas and checks.

---

## Purchasing a Goal

**Mark as purchased** works at any progress, for example when the item goes on sale before the goal is funded. The user enters:

- the price paid (default: the target amount)
- an expense category
- the purchase date (today or earlier)

`completeGoal()` in `lib/supabase/mutations/saving-goal.ts` then does two writes:

1. It sets `status` to `completed` and `completed_at` to now, **only if the goal is still active**. If another request already completed it, nothing is charged.
2. It records the price as an `expense` on the goal's account through `insertTransaction()`, named after the goal. The balance goes down by the price.

If step 2 fails, the goal goes back to active. Once a goal is completed, its saved amount no longer counts as reserved, and the goal can't be edited or funded.

The expense counts toward budgets like any other expense in its category; see [budgets.md](budgets.md).

---

## Progress and Pace

Each active card shows saved / target, a progress bar, and one status line:

| Situation          | Status line                                      |
| :----------------- | :----------------------------------------------- |
| Fully funded       | "Ready to buy" (the bar turns green)             |
| No target date     | The amount still missing                         |
| Target date ahead  | The amount to save per month to reach it by then |
| Target date passed | "The target date … has passed" (amber)           |

The monthly amount is the missing amount divided by the calendar months from today to the target date, at least one, rounded up (`monthlyPace()` in `lib/saving-goal/progress.ts`).

### Underfunded goals

The balance can drop below what is reserved, because expenses are not limited to the available amount. When an account's balance is less than the total its active goals have reserved, every active goal on that account shows an **Underfunded** badge.

---

## UI

- **Header**: **New goal** opens the goal form
- **Summary card**: total saved and total target across active goals, the amount still needed, and how many goals were purchased. It names a currency only when every active goal's account uses the same one; otherwise amounts are formatted as `ALL`
- **Grid**: active goals and an add card, or an empty state when there are no goals. Purchased goals are listed below under **Purchased**
- **Cover image**: the first image, if any. Clicking it opens the gallery
- **Card menu**: **Add money**, **Withdraw**, **Mark as purchased**, **Edit**, **History** and **Delete**. Clicking an active card also opens the edit form. Purchased goals offer only **History** and **Delete**
- **History**: every reservation and withdrawal, newest first, with its note

Deleting asks for confirmation. For an active goal, the text says the money set aside becomes available again; for a purchased goal, it says the purchase transaction is kept.

The account picker in the goal form lists accounts that aren't archived, each with its available amount.

---

## Images

A goal can have up to 5 images of the thing the user wants to buy. They are JPEG, PNG or WebP files of at most 5 MB, stored in the private `saving-goal-images` bucket. The `saving_goal_images` table stores only their paths; see [storage.md](storage.md).

- The goal form has an image field for adding, removing and choosing the cover. New images upload when the form is saved
- The card shows the cover. Clicking it opens a gallery with every image
- Images can change only while the goal is active. A purchased goal keeps its images
- Removing an image, or deleting the goal or its account, also deletes the files

---

## Limitations

- **Two writes when purchasing.** Marking the goal as completed and recording the expense are separate statements. If the expense fails, the goal goes back to active, but `insertTransaction()` updates the balance before inserting the row, so a failure there can leave the balance changed (see "Partial writes" in the known bugs).
- **Deleting the purchase doesn't reopen the goal.** Deleting the expense in Transactions restores the balance, but the goal stays purchased.
- **Concurrent reservations.** The limits are checked before writing, without a lock. Two requests at the same time can together reserve more than the account has available.
- **Reserved money is only visible here.** The accounts page and the dashboard show balances without subtracting what is reserved.
- **No currency conversion.** The summary card adds goals on accounts with different currencies without conversion.
- **Deleting an account deletes its goals**, their allocations, and their images (`ON DELETE CASCADE`, and the account action removes the files).
- **Image updates aren't atomic.** `setGoalImages()` writes rows one by one before the goal's other fields are saved. A failure partway can leave some image changes saved and the rest not. The storage limitations are in [storage.md](storage.md#limitations).

---

## File Map

```
app/(app-layout)/savings/
├── page.tsx                         # Loads goals, accounts and categories; error state
├── loading.tsx                      # Skeleton
├── actions.ts                       # create, update, delete, reserve, release, complete
├── context/savings-context.tsx      # SavingsProvider: goals, accounts, expense categories, availableOn()
└── _components/
    ├── header/                      # Page header with "New goal"
    ├── savings-summary/             # Totals across active goals
    ├── goal-grid/                   # Grid, empty state, goal card
    ├── goal-form/                   # Create/edit form
    ├── allocation-form/             # Add money / withdraw
    ├── complete-goal-form/          # Mark as purchased
    ├── goal-history/                # Allocation list
    ├── goal-gallery/                # Image gallery dialog
    └── use-validation-messages.ts   # Translated messages for the shared schemas

lib/saving-goal/
├── progress.ts                      # savedAmount, reservedByAccount, monthlyPace, ...
└── saving-goal-validation.ts        # Schemas and the reserve/release/edit rules

lib/supabase/queries/saving-goal.ts      # listSavingGoals, getSavingGoalRow, getAccountFunds
lib/supabase/mutations/saving-goal.ts    # completeGoal
lib/supabase/mutations/saving-goal-images.ts  # setGoalImages, deleteWithGoalImages
types/saving-goal/saving-goal-types.ts   # SavingGoal, SavingGoalAllocation and their _Response types
__tests__/savings/                       # Progress, validation, action, image and query tests
```

See [database.md](database.md#saving_goals) for the tables and [api.md](api.md#saving-goal-actions) for the action signatures.
