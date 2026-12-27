# Analytics

This document explains what the analytics page shows for a date range, how each figure is calculated, and what clicking an item opens.

---

## Overview

The analytics page answers four questions for a range of days: where the money went (spending by category), what subscriptions cost, how much came into and left each account, and what moved between accounts.

The page is read-only. `getAnalyticsData(range, now)` in `app/(app-layout)/analytics/analytics-data.ts` loads the data once and computes every figure on the server:

1. Fetch in parallel:
   - every transaction from the start of the [comparison range](#comparison-with-the-previous-range) to the end of the selected range (`listTransactions`)
   - the recurring transactions (`listRecurringTransactions`)
2. Build an `AnalyticsSummary` with `buildAnalyticsSummary()` in `lib/analytics/summary.ts`. This module is pure and unit-tested.

If either fetch fails, the header stays usable and the page shows an error state instead of the cards.

---

## Date Range

The range is kept in the URL as `?from=yyyy-MM-dd&to=yyyy-MM-dd`, and both days are included. `parseAnalyticsRange()` in `lib/analytics/range.ts` reads it:

- Without params, the range runs from the first day of the current month to the end of today.
- A missing or invalid end (such as `2026-02-31`) falls back to that default end on its own; the other end is kept.
- Reversed ends are swapped.

The date range picker in the header (`components/date-range-picker/`) shows two months, or one on a phone. Days picked in the calendar stay a draft until **Apply**, so the first click doesn't reload the page. The presets (this month, last month, last 3 months, this year, last 12 months) apply at once. Applying a range closes the detail sheet and replaces the URL. The current figures stay dimmed until the new ones arrive.

### Chart Points

The bucket size depends on the range's length:

| Range length | One chart point per |
|:---|:---|
| Up to 31 days | Day |
| 32 to 92 days | Week, starting on Monday |
| 93 days or more | Month |

The first and last week or month are cut to the range, so buckets cover it without gaps and their sums equal the range totals.

---

## Comparison With the Previous Range

Changes compare the range with the **same number of days just before it**. For example, 1–18 March compares with 11–28 February. A change is hidden ("Nothing to compare with yet") when the previous value is `0`, as on the dashboard.

---

## Which Transactions Count

| Figure | `income` | `expense` | `subscription` | `transfer` |
|:---|:---|:---|:---|:---|
| Income | Yes | | | |
| Spending, cash flow, spending by category | | Yes | Yes | |
| Subscriptions | | | Yes | |
| Transfers | | | | Yes |

Transfers never count as income or spending. They appear only in the account flows and the transfers card.

---

## Cards

| Card | Shows | Click opens |
|:---|:---|:---|
| Income | `income` transactions in the range, and the change against the previous range | — |
| Spending | `expense` and `subscription` transactions, and the change | — |
| Net saved | Income minus spending, and the share of income saved (or how much more was spent than earned) | — |
| Subscriptions | `subscription` transactions, the change, and their share of spending | — |
| Cash flow | Income and spending per chart point. Footer: average spending per point started so far, and the point with the most spending | A column, or the highest-spending point, opens that point's income and spending |
| Spending by category | A donut of the four largest categories plus **Other** (five slices at most), and a list of every category with amount, share, number of transactions, and change against the previous range. "New" means nothing was spent in that category before | A slice (except **Other**) or a list row opens the category |
| Money by account | For each account with activity: income, transfers in, spending, and transfers out as grouped columns, and a list with each account's net. Accounts are ordered by the total money they moved | A column group or a row opens the account |
| Transfers between accounts | Transfers grouped by source and destination, with total and count | A row opens that pair's transfers |
| Subscriptions | Total charged in the range, the monthly cost of active recurring transactions, and the charges grouped by subscription | A row opens that subscription's charges |

Archived accounts appear in the account flows and transfers like any other account when they had activity in the range.

---

## Subscriptions

Subscription charges have no link to the recurring transaction that made them. The cron names each charge `"{name} Subscription"` (see [subscriptions.md](subscriptions.md#processing-flow)), so the page groups charges by transaction name and links a group to the recurring transaction whose name gives that charge name. A linked group shows its frequency and, while active, its next charge date. A group whose recurring transaction is paused shows **Paused**; a group with no match shows **No longer set up**.

The monthly cost covers every active recurring transaction, whether or not it charged anything in the range. Each amount is converted to a monthly average with `monthlyEquivalent()`:

| Frequency | Monthly cost |
|:---|:---|
| `daily` | amount × 365 ÷ 12 |
| `weekly` | amount × 52 ÷ 12 |
| `monthly` | amount |
| `quarterly` | amount ÷ 3 |
| `yearly` | amount ÷ 12 |

---

## Detail Sheet

Clicking an item opens a sheet on the right with its figures for the range. `describeSelection()` in `lib/analytics/selection.ts` picks the item's transactions and adds them up:

| Item | Transactions | Figures |
|:---|:---|:---|
| Category | Its `expense` and `subscription` transactions | Total, count, average, largest; share of spending and change |
| Account | Every transaction from it, and transfers into it | Money in (income and transfers in), money out (spending and transfers out), net, count |
| Transfer pair | Transfers from the source to the destination | Total, count, average, largest |
| Subscription | Charges with the group's name | Total, count, average, largest; frequency, status and next charge |
| Chart point | Income and spending in that day, week or month | Income, spending, net, count |

Except for a chart point, the sheet also charts the item over the range's chart points. It lists up to 100 transactions, newest first.

**View all transactions** opens the transactions page with [URL filters](transactions.md#url-filters) that `selectionFilters()` builds from the item and the range:

| Item | Filters | Differs from the sheet |
|:---|:---|:---|
| Category | `category` | — |
| Account | `account` | — |
| Transfer pair | `type=transfer`, `account` = the source | Also lists the source account's other transfers, in and out |
| Subscription | `type=subscription`, `name` | — |
| Chart point | That point's `from` and `to` only | Also lists transfers made in that period |

Spending without a known category can't be expressed as a filter, so its sheet has no **View all** button. The account and subscription sheets also link to the accounts and recurring transactions pages.

---

## Limitations

- **One currency:** amounts in different currencies are added without conversion and formatted as Albanian lek (`ALL`).
- **Time zone:** day, week and month boundaries use the server's time zone, and the URL's days are read in it.
- **Subscription names:** renaming a recurring transaction, or charges recorded before a rename, split its charges into separate groups, and the old group shows **No longer set up**.
- **Transfers without a destination:** because of the known bug that lets a transfer be saved without `toAccountId`, such transfers appear as a pair with **No destination** and count only as transfers out of the source account.
- **Budgets:** the page doesn't compare spending with budget limits.

---

## File Map

```
app/(app-layout)/analytics/
├── page.tsx                          # Reads ?from= and ?to=, loads the data, error state
├── loading.tsx                       # Loading skeleton (DashboardLoadingLayout)
├── analytics-data.ts                 # getAnalyticsData: fetches and builds the summary
└── _components/
    ├── analytics-provider/           # Range, figures, selected item and pending state (client)
    ├── header/                       # Page header with the date range picker
    ├── summary-cards/                # Four summary cards (shared InformationCard)
    ├── cash-flow/
    ├── spending-by-category/
    ├── account-flows/
    ├── transfers/
    ├── subscriptions/
    ├── detail-sheet/                 # The sheet opened by clicking an item
    └── section-empty/                # Empty state of one card

lib/analytics/
├── range.ts                          # Parsing the URL, presets, comparison range, chart points
├── summary.ts                        # buildAnalyticsSummary, monthlyEquivalent
└── selection.ts                      # describeSelection, selectionFilters

components/date-range-picker/         # DateRangePicker with presets
lib/transaction/filters.ts            # Transactions page URL filters and transactionsHref
__tests__/analytics/                  # Range parsing, buckets, summary figures, selections
```
