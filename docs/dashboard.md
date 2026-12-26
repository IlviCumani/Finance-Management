# Dashboard

This document explains what each dashboard figure shows and how it is calculated.

---

## Overview

The dashboard is read-only. `getDashboardData()` in `app/(app-layout)/dashboard/dashboard-data.ts` loads the data once, computes every figure on the server, and passes the results to the cards:

1. Fetch all accounts, including archived ones, with `listAccounts({ includeArchived: true })`
2. Fetch the transactions of the current month and the five months before it with `listTransactions({ from, to })`
3. Compute the totals, comparisons, and chart data

---

## Cards

| Card | Shows | Calculation |
|:---|:---|:---|
| Total balance | Sum of all account balances | Change: compared with the total before this month's income and expenses |
| Monthly income | This month's `income` transactions | Change: compared with last month |
| Monthly expenses | This month's `expense` and `subscription` transactions | Change: compared with last month |
| Accounts distribution | Each account's share of the total balance | `currentBalance / totalBalance` |
| Balance trend | Balance of each account over six months (line chart) | See [Balance Trend](#balance-trend) |
| Expense breakdown | This month's `expense` transactions by category (pie chart) | Subscriptions are not included |
| Monthly comparison | Income and expenses for the last three months (bar chart) | The footer shows income minus expenses for the three months |
| Recurring subscriptions | `subscription` transactions recorded this month, with their total | Charges the CRON job has already made, not upcoming ones |

The percentage change is hidden when the previous value is `0`.

---

## Which Transactions Count as Expenses

The answer differs between features:

| Figure | `expense` | `subscription` |
|:---|:---|:---|
| Monthly expenses, monthly comparison | Yes | Yes |
| Expense breakdown | Yes | No |
| Budget spend ([budgets.md](budgets.md)) | Yes | No |

Transfers never count as income or expenses.

---

## Balance Trend

Past balances are not stored. The chart starts from the current balances and works backward month by month, undoing each transaction: income is subtracted, expenses and subscriptions are added back, and transfers are reversed on both accounts. It uses `reverseBalanceChanges(balanceChanges(...))` from `lib/transaction/balance.ts`, the same rule that creating and deleting a transaction apply.

Each point is the balance at the end of that month; the last point is the current balance. The result is only as accurate as the transaction history. An account's opening balance is not a transaction, so an account appears to have held it in earlier months too.

---

## Limitations

- **One currency:** balances and amounts in different currencies are added without conversion, and every total is formatted as Albanian lek (`ALL`)
- **Negative values:** `formatCurrency()` drops the sign, so a negative total balance or negative savings looks positive
- **Account names:** the balance trend uses the account name as its key, so accounts with the same name share one line
- **Month names** are always in English
- **Errors:** if loading fails, the cards show empty states and zeros instead of an error message

---

## File Map

```
app/(app-layout)/dashboard/
├── page.tsx                          # Page header + layout
├── loading.tsx                       # Loading skeleton
├── dashboard-data.ts                 # getDashboardData and its calculations
├── utils.ts                          # isIncome, isExpense, sumBy, month filters, percentage change
└── _components/
    ├── header/
    └── layout/
        ├── index.tsx                 # Loads the data and arranges the cards
        ├── information-cards/        # Four summary cards
        ├── balance-trend/
        ├── expense-breakdown/
        ├── monthly-comparison/
        └── recurring-subscriptions/
```
