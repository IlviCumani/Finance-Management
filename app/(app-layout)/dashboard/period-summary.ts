import {
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  max,
  min,
  startOfMonth,
  subMonths,
  type Locale,
} from "date-fns"

import {
  balanceChanges,
  reverseBalanceChanges,
} from "@/lib/transaction/balance"
import {
  getPercentageDifference,
  isExpense,
  isIncome,
} from "@/lib/transaction/classify"
import type { Account } from "@/types/account/account-types"
import type { Transaction } from "@/types/transaction/transaction-types"

import { PERIOD_MONTHS, type PeriodKey } from "./period"

export type DateRange = { from: Date; to: Date }

/**
 * The months a period covers: the current month and the months before it,
 * up to the end of the current month.
 */
export function periodRange(key: PeriodKey, now: Date): DateRange {
  return {
    from: startOfMonth(subMonths(now, PERIOD_MONTHS[key] - 1)),
    to: endOfMonth(now),
  }
}

/**
 * The span to compare a period with: the same months one period earlier, up
 * to the same day as today. Moving back clamps to the end of shorter months,
 * so 31 March compares with the last day of February.
 */
export function previousRange(key: PeriodKey, now: Date): DateRange {
  const months = PERIOD_MONTHS[key]
  return {
    from: subMonths(periodRange(key, now).from, months),
    to: endOfDay(subMonths(now, months)),
  }
}

export type Bucket = { label: string; start: Date; end: Date }

/**
 * The chart points of a period: days for a month, weeks starting on Monday
 * for three months, and months for a year. Buckets cover the whole range
 * without gaps, so their sums add up to the period totals.
 */
export function periodBuckets(
  key: PeriodKey,
  range: DateRange,
  locale: Locale
): Array<Bucket> {
  switch (key) {
    case "month":
      return eachDayOfInterval({ start: range.from, end: range.to }).map(
        (day) => ({
          label: format(day, "d MMM", { locale }),
          start: day,
          end: endOfDay(day),
        })
      )
    case "quarter":
      return eachWeekOfInterval(
        { start: range.from, end: range.to },
        { weekStartsOn: 1 }
      ).map((weekStart) => {
        const start = max([weekStart, range.from])
        return {
          label: format(start, "d MMM", { locale }),
          start,
          end: min([endOfWeek(weekStart, { weekStartsOn: 1 }), range.to]),
        }
      })
    case "year":
      return eachMonthOfInterval({ start: range.from, end: range.to }).map(
        (month) => ({
          label: format(month, "LLL yyyy", { locale }),
          start: month,
          end: endOfMonth(month),
        })
      )
  }
}

export type CategorySpend = {
  /** `null` for transactions without a known category. */
  id: string | null
  name: string
  amount: number
  /** Share of the period's spending, from 0 to 100. */
  share: number
}

export type AccountSeries = {
  id: string
  /** The account name, numbered when several accounts share it. */
  label: string
}

export type BalancePoint = {
  label: string
  /** Each account's balance at the end of the bucket, by account id. */
  balances: Record<string, number>
}

export type PeriodSummary = {
  key: PeriodKey
  /** The first day of the period, formatted for the UI. */
  startLabel: string
  income: number
  /** `expense` and `subscription` transactions. */
  spending: number
  net: number
  /** Net as a share of income; `undefined` without income. */
  savingsRate: number | undefined
  /** Change against `previousRange`, in percent; `undefined` when that was 0. */
  incomeChange: number | undefined
  spendingChange: number | undefined
  /** Sum of the current balances. */
  balance: number
  /** Total balance just before the period started. */
  balanceAtStart: number
  balanceChange: number | undefined
  cashFlow: Array<{ label: string; income: number; spending: number }>
  /**
   * Income and spending added up bucket by bucket, through today or the last
   * bucket with a transaction, whichever is later. The last point equals the
   * period totals.
   */
  runningTotals: Array<{ label: string; income: number; spending: number }>
  /** Spending divided by the buckets (days, weeks, months) started so far. */
  averageSpending: number
  /** The bucket with the most spending; `null` without spending. */
  peakSpending: { label: string; amount: number } | null
  /** Every category with spending, largest first. */
  spendingByCategory: Array<CategorySpend>
  balanceTrend: { accounts: Array<AccountSeries>; points: Array<BalancePoint> }
}

type SummaryInput = {
  key: PeriodKey
  now: Date
  accounts: Array<Account>
  /**
   * Every transaction from the start of the previous range on, including
   * future-dated ones: the balance history undoes them all.
   */
  transactions: Array<Transaction>
  locale: Locale
  unknownCategory: string
}

export function buildPeriodSummary({
  key,
  now,
  accounts,
  transactions,
  locale,
  unknownCategory,
}: SummaryInput): PeriodSummary {
  const range = periodRange(key, now)
  const previous = previousRange(key, now)
  const current = transactions.filter((t) => isWithin(t, range))
  const before = transactions.filter((t) => isWithin(t, previous))

  const income = sum(current.filter(isIncome))
  const spending = sum(current.filter(isExpense))
  const net = income - spending

  const buckets = periodBuckets(key, range, locale)
  // Balances are history: buckets that haven't started yet are left out.
  const pastBuckets = buckets.filter((bucket) => bucket.start <= now)
  const [startBalances, ...bucketBalances] = balancesAt(
    [new Date(range.from.getTime() - 1), ...pastBuckets.map((b) => b.end)],
    accounts,
    transactions
  )

  const balance = totalOf(
    new Map(accounts.map((a) => [a.id, a.currentBalance])),
    accounts
  )
  const balanceAtStart = totalOf(startBalances, accounts)

  const cashFlow = buckets.map((bucket) => {
    const inBucket = current.filter((t) => isWithin(t, toRange(bucket)))
    return {
      label: bucket.label,
      income: sum(inBucket.filter(isIncome)),
      spending: sum(inBucket.filter(isExpense)),
    }
  })
  const lastActive = cashFlow.findLastIndex(
    (point) => point.income > 0 || point.spending > 0
  )
  const runningTotals: PeriodSummary["runningTotals"] = []
  for (const [index, point] of cashFlow.entries()) {
    if (index >= Math.max(pastBuckets.length, lastActive + 1)) break
    const previous = runningTotals.at(-1)
    runningTotals.push({
      label: point.label,
      income: (previous?.income ?? 0) + point.income,
      spending: (previous?.spending ?? 0) + point.spending,
    })
  }
  const peak = cashFlow.reduce<(typeof cashFlow)[number] | null>(
    (best, point) => (point.spending > (best?.spending ?? 0) ? point : best),
    null
  )

  return {
    key,
    startLabel: format(range.from, "d MMM yyyy", { locale }),
    income,
    spending,
    net,
    savingsRate: income > 0 ? (net / income) * 100 : undefined,
    incomeChange: getPercentageDifference(income, sum(before.filter(isIncome))),
    spendingChange: getPercentageDifference(
      spending,
      sum(before.filter(isExpense))
    ),
    balance,
    balanceAtStart,
    balanceChange: getPercentageDifference(balance, balanceAtStart),
    cashFlow,
    runningTotals,
    averageSpending: spending / Math.max(1, pastBuckets.length),
    peakSpending: peak ? { label: peak.label, amount: peak.spending } : null,
    spendingByCategory: spendingByCategory(
      current.filter(isExpense),
      spending,
      unknownCategory
    ),
    balanceTrend: balanceTrend(accounts, pastBuckets, bucketBalances),
  }
}

/**
 * The largest categories, with the rest added up as one `Other` entry, so a
 * chart never has more slices than `limit`.
 */
export function topCategories(
  categories: Array<CategorySpend>,
  limit: number,
  otherLabel: string
): Array<CategorySpend> {
  if (categories.length <= limit) return categories

  const top = categories.slice(0, limit - 1)
  const rest = categories.slice(limit - 1)
  return [
    ...top,
    {
      id: null,
      name: otherLabel,
      amount: sum(rest),
      share: rest.reduce((acc, c) => acc + c.share, 0),
    },
  ]
}

function spendingByCategory(
  expenses: Array<Transaction>,
  total: number,
  unknownCategory: string
): Array<CategorySpend> {
  const byId = new Map<string | null, CategorySpend>()
  for (const t of expenses) {
    const id = t.transactionCategory?.id ?? null
    const entry = byId.get(id) ?? {
      id,
      name: t.transactionCategory?.name ?? unknownCategory,
      amount: 0,
      share: 0,
    }
    entry.amount += t.amount
    byId.set(id, entry)
  }

  return [...byId.values()]
    .map((entry) => ({
      ...entry,
      share: total > 0 ? (entry.amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
}

/**
 * Past balances aren't stored. Starting from the current balances, undo every
 * transaction dated after each point, newest first, with the same rule that
 * deleting a transaction applies. `ends` must be in ascending order.
 */
function balancesAt(
  ends: Array<Date>,
  accounts: Array<Account>,
  transactions: Array<Transaction>
): Array<Map<string, number>> {
  const newestFirst = [...transactions].sort((a, b) => timeOf(b) - timeOf(a))
  const balances = new Map(accounts.map((a) => [a.id, a.currentBalance]))
  const result: Array<Map<string, number>> = new Array(ends.length)

  let next = 0
  for (let index = ends.length - 1; index >= 0; index--) {
    const end = ends[index].getTime()
    while (next < newestFirst.length && timeOf(newestFirst[next]) > end) {
      const t = newestFirst[next++]
      if (!t.account) continue

      const undo = reverseBalanceChanges(
        balanceChanges({
          transactionType: t.transactionType,
          amount: t.amount,
          accountId: t.account.id,
          toAccountId: t.transferredToAccount?.id,
        })
      )
      for (const { accountId, delta } of undo) {
        balances.set(accountId, (balances.get(accountId) ?? 0) + delta)
      }
    }
    result[index] = new Map(balances)
  }

  return result
}

function balanceTrend(
  accounts: Array<Account>,
  buckets: Array<Bucket>,
  balances: Array<Map<string, number>>
): PeriodSummary["balanceTrend"] {
  // An account that held nothing during the whole period adds an empty line.
  const shown = accounts.filter((account) =>
    balances.some((point) => (point.get(account.id) ?? 0) !== 0)
  )

  const seen = new Map<string, number>()
  const series = shown.map((account) => {
    const count = (seen.get(account.name) ?? 0) + 1
    seen.set(account.name, count)
    return {
      id: account.id,
      label: count === 1 ? account.name : `${account.name} (${count})`,
    }
  })

  return {
    accounts: series,
    points: buckets.map((bucket, index) => ({
      label: bucket.label,
      balances: Object.fromEntries(
        shown.map((a) => [a.id, balances[index].get(a.id) ?? 0])
      ),
    })),
  }
}

function totalOf(
  balances: Map<string, number>,
  accounts: Array<Account>
): number {
  return accounts.reduce((acc, a) => acc + (balances.get(a.id) ?? 0), 0)
}

function toRange(bucket: Bucket): DateRange {
  return { from: bucket.start, to: bucket.end }
}

function timeOf(t: Transaction): number {
  return new Date(t.transactionDate).getTime()
}

function isWithin(t: Transaction, { from, to }: DateRange): boolean {
  const time = timeOf(t)
  return time >= from.getTime() && time <= to.getTime()
}

function sum(items: Array<{ amount: number }>): number {
  return items.reduce((acc, item) => acc + item.amount, 0)
}
