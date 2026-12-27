# Dashboard

This document explains what each dashboard figure shows, how it is calculated, and how the period switch works.

---

## Overview

The dashboard is read-only. `getDashboardData(now)` in `app/(app-layout)/dashboard/dashboard-data.ts` loads the data once and computes every figure on the server:

1. Fetch in parallel:
   - all accounts, including archived ones (`listAccounts({ includeArchived: true })`)
   - every transaction from the start of the month 23 months ago, with no upper date bound (`listTransactions`)
   - budget categories with this month's spend (`listBudgetCategories`) and the total budget (`getTotalBudget`)
   - saving goals (`listSavingGoals`)
2. Build one `PeriodSummary` for each period with `buildPeriodSummary()` in `period-summary.ts`. This module is pure and unit-tested.
3. Pick out the active goals, sorted by progress, and this month's subscription charges.

If any fetch fails, the page shows an error state instead of the cards.

---

## Periods

A tab switch in the page header chooses the period. Every period is computed on the server up front, so switching needs no request.

| Period | Key | Covers | Chart points |
|:---|:---|:---|:---|
| This month | `month` | The current calendar month | Days |
| 3 months | `quarter` | The current month and the 2 before it | Weeks starting on Monday; the first and last are cut to the period |
| 12 months | `year` | The current month and the 11 before it | Months |

Each period runs to the end of the current month, so transactions dated later this month are included. The selected period is kept in the URL as `?period=month|quarter|year`. Any other value means `month`.

`PeriodTabs` (`_components/period-tabs/`) is the only client component involved. It wraps the page in the shadcn `Tabs` root, and each period's cards are server-rendered inside a `TabsContent`. On change it calls `window.history.replaceState` rather than navigating.

### Which cards follow the period

| Follows the period | Always current |
|:---|:---|
| Summary cards, cash flow, spending by category, balance trend | Budgets (this month), saving goals, subscriptions (this month), accounts |

---

## Comparison With the Previous Period

Income and spending changes compare the period with **the same days one period earlier**: the period's start moved back by its length, up to today's date moved back by the same amount. For example, on 10 March the month view compares 1–10 March with 1–10 February. Moving back a month clamps to the end of shorter months, so 31 March compares with the whole of February.

The total balance compares the current total with the total just before the period started, rebuilt as described in [Balance History](#balance-history).

A change is hidden ("Nothing to compare with yet") when the previous value is `0`. Percentages are computed against the absolute previous value, so an overdrawn balance that rises shows a rise. A rise is shown in green for balance and income, and in red for spending.

---

## Cards

| Card | Shows | Calculation |
|:---|:---|:---|
| Total balance | Sum of all current account balances | Change since the start of the period |
| Income | `income` transactions in the period | Change against the previous period |
| Spending | `expense` and `subscription` transactions in the period | Change against the previous period |
| Net saved | Income minus spending | The share of income saved, or how much more was spent than earned |
| Cash flow | Income and spending over the period | Month: running totals day by day. 3 and 12 months: one column per week or month. Footer: average spending per day, week or month started so far, and the day, week or month with the most spending |
| Where your money goes | Spending by category: a donut and a ranked list with amounts and shares | Grouped by category id. The four largest are listed and the rest are added up as **Other**. The total equals the Spending card |
| Budgets | Total budget and up to five budget categories, highest utilization first | Same figures as the budgets page; see [budgets.md](budgets.md) |
| Saving goals | Up to four active goals, closest to their target first | `progressPercent` and `monthlyPace` from `lib/saving-goal/progress.ts`, as on the savings page |
| Recurring subscriptions | `subscription` transactions recorded this month, with their total | Charges the cron job has already made, not upcoming ones |
| Balance trend | Balance of each account at the end of each day, week or month | See [Balance History](#balance-history) |
| Accounts | Each account's current balance and share of the money held | Shares use positive balances only. Archived accounts with a zero balance are hidden |

The cash flow buckets cover the whole period, so their sums equal the Income and Spending cards. The month view's running totals stop at today, or at the last day with a transaction if that is later.

---

## Which Transactions Count as Spending

| Figure | `expense` | `subscription` |
|:---|:---|:---|
| Spending card, cash flow, spending by category | Yes | Yes |
| Budgets card ([budgets.md](budgets.md)) | Yes | No |

The budgets card says so in its footer. Transfers never count as income or spending.

---

## Balance History

Past balances are not stored. Starting from the current balances, `buildPeriodSummary` sorts transactions newest first and undoes every transaction dated after each point: income is subtracted, expenses and subscriptions are added back, and transfers are reversed on both accounts. It uses `reverseBalanceChanges(balanceChanges(...))` from `lib/transaction/balance.ts`, the same rule that creating and deleting a transaction apply.

Each point is the balance at the end of its day, week or month. Points that haven't started yet are left out, so the line ends today. Future-dated transactions are already in the current balance, which is why they are fetched without an upper bound and undone too. As a result, the last point can differ from the Total balance card when a transaction is dated after today.

The result is only as accurate as the transaction history. An account's opening balance is not a transaction, so an account appears to have held it in earlier periods too. Accounts with a zero balance at every point get no line. When several accounts share a name, the later ones are numbered, for example "Cash (2)".

---

## Limitations

- **One currency:** balances and amounts in different currencies are added without conversion. Totals are formatted as Albanian lek (`ALL`); the accounts card and goal amounts use each account's currency
- **Time zone:** period, day and week boundaries use the server's time zone
- **Category names:** two categories with the same name stay separate in the list, but the donut's tooltip and colours are keyed by name

---

## File Map

```
app/(app-layout)/dashboard/
├── page.tsx                          # Reads ?period=, loads the data, error state
├── loading.tsx                       # Loading skeleton (components/page-status/loading/dashboard-loading-layout.tsx)
├── dashboard-data.ts                 # getDashboardData: fetches and assembles everything
├── period.ts                         # PERIOD_KEYS, PERIOD_MONTHS, parsePeriodKey (client-safe)
├── period-summary.ts                 # Pure period maths: ranges, buckets, totals, balance history
└── _components/
    ├── header/                       # Page header with the period tabs
    ├── period-tabs/                  # PeriodTabs (Tabs root + URL), PeriodTabsList
    └── layout/
        ├── index.tsx                 # Arranges the cards for one period
        ├── charts.tsx                # Client wrappers that add a compact y-axis (hooks/use-compact-number.ts)
        ├── information-cards/        # Four summary cards, built from the shared InformationCard
        ├── cash-flow/
        ├── spending-by-category/
        ├── budgets-overview/
        ├── goals-progress/
        ├── recurring-subscriptions/
        ├── balance-trend/
        └── accounts-distribution/

app/(app-layout)/_components/information-card/  # InformationCard, and changeTrend in trend.ts (shared with analytics)
lib/transaction/classify.ts           # isIncome, isExpense, getPercentageDifference
lib/budget/utilization.ts             # Budget thresholds shared with the budgets page
__tests__/dashboard/                  # Period ranges, buckets, totals and balance history
```
