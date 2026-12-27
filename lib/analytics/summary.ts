import type { Locale } from "date-fns"

import {
  getPercentageDifference,
  isExpense,
  isIncome,
} from "@/lib/transaction/classify"
import type {
  RecurringTransaction,
  RecurringTransactionFrequency,
} from "@/types/recurring-transactions/recurring-transactions-type"
import type { Transaction } from "@/types/transaction/transaction-types"
import type { TransactionCategoryType } from "@/types/transaction-category/transaction-category-types"

import {
  bucketSize,
  rangeBuckets,
  type BucketSize,
  type DateRange,
} from "./range"

/**
 * A transaction as the analytics page needs it: flat and serializable, so the
 * detail sheet can filter it on the client. `date` is an ISO string.
 */
export type AnalyticsTransaction = {
  id: string
  name: string
  amount: number
  date: string
  type: TransactionCategoryType
  accountId: string | null
  accountName: string | null
  toAccountId: string | null
  toAccountName: string | null
  categoryId: string | null
  categoryName: string
}

/** A bucket with ISO dates, so it can be passed to Client Components. */
export type AnalyticsBucket = { label: string; start: string; end: string }

export type CategoryBreakdown = {
  /** `null` for transactions without a known category. */
  id: string | null
  name: string
  amount: number
  /** Share of the range's spending, from 0 to 100. */
  share: number
  count: number
  /** Change against the previous range in percent; `undefined` when that was 0. */
  change: number | undefined
}

export type AccountFlow = {
  id: string
  name: string
  income: number
  transfersIn: number
  /** `expense` and `subscription` transactions. */
  spending: number
  transfersOut: number
  /** Everything in minus everything out. */
  net: number
  count: number
}

export type TransferPair = {
  fromId: string
  fromName: string
  /** `null` when the transfer has no destination account. */
  toId: string | null
  toName: string | null
  amount: number
  count: number
}

export type SubscriptionGroup = {
  /** The transaction name the charges share, which identifies the group. */
  key: string
  name: string
  amount: number
  count: number
  lastChargedAt: string
  /** The recurring transaction that made the charges, when it can be found. */
  recurring: {
    id: string
    frequency: RecurringTransactionFrequency
    amount: number
    nextRunAt: string
    isActive: boolean
  } | null
}

export type AnalyticsSummary = {
  range: { from: string; to: string }
  bucketSize: BucketSize
  buckets: Array<AnalyticsBucket>
  totals: {
    income: number
    /** `expense` and `subscription` transactions. */
    spending: number
    net: number
    /** Net as a share of income; `undefined` without income. */
    savingsRate: number | undefined
    subscriptions: number
    transfers: number
    incomeChange: number | undefined
    spendingChange: number | undefined
    subscriptionsChange: number | undefined
    transfersChange: number | undefined
  }
  cashFlow: Array<{ label: string; income: number; spending: number }>
  /** Spending divided by the buckets started so far. */
  averageSpending: number
  /** The bucket with the most spending; `null` without spending. */
  peakSpending: { index: number; label: string; amount: number } | null
  /** Every category with spending, largest first. */
  spendingByCategory: Array<CategoryBreakdown>
  /** Every account with activity in the range, most money moved first. */
  accountFlows: Array<AccountFlow>
  /** Transfers grouped by source and destination, largest first. */
  transferPairs: Array<TransferPair>
  subscriptions: {
    groups: Array<SubscriptionGroup>
    /** What the active recurring transactions cost per month on average. */
    committedMonthly: number
    activeCount: number
  }
  /** Every transaction in the range, newest first. */
  transactions: Array<AnalyticsTransaction>
}

type SummaryInput = {
  range: DateRange
  previous: DateRange
  now: Date
  /** Every transaction in `previous` and `range`; others are ignored. */
  transactions: Array<Transaction>
  recurring: Array<RecurringTransaction>
  locale: Locale
  unknownCategory: string
}

/** The name the cron gives the transactions a recurring transaction makes. */
export function subscriptionChargeName(recurringName: string): string {
  return `${recurringName} Subscription`
}

const MONTHS_PER_YEAR = 12

/** What a recurring charge costs per month on average. */
export function monthlyEquivalent(
  amount: number,
  frequency: RecurringTransactionFrequency
): number {
  switch (frequency) {
    case "daily":
      return (amount * 365) / MONTHS_PER_YEAR
    case "weekly":
      return (amount * 52) / MONTHS_PER_YEAR
    case "monthly":
      return amount
    case "quarterly":
      return amount / 3
    case "yearly":
      return amount / MONTHS_PER_YEAR
  }
}

export function buildAnalyticsSummary({
  range,
  previous,
  now,
  transactions,
  recurring,
  locale,
  unknownCategory,
}: SummaryInput): AnalyticsSummary {
  const current = transactions
    .filter((t) => isWithin(t, range))
    .sort((a, b) => timeOf(b) - timeOf(a))
  const before = transactions.filter((t) => isWithin(t, previous))

  const income = sum(current.filter(isIncome))
  const spending = sum(current.filter(isExpense))
  const subscriptions = sum(current.filter(isSubscription))
  const transfers = sum(current.filter(isTransfer))

  const buckets = rangeBuckets(range, locale)
  const cashFlow = buckets.map((bucket) => {
    const inBucket = current.filter((t) =>
      isWithin(t, { from: bucket.start, to: bucket.end })
    )
    return {
      label: bucket.label,
      income: sum(inBucket.filter(isIncome)),
      spending: sum(inBucket.filter(isExpense)),
    }
  })
  const started = buckets.filter((bucket) => bucket.start <= now).length
  const peakIndex = cashFlow.reduce(
    (best, point, index) =>
      point.spending > (cashFlow[best]?.spending ?? 0) ? index : best,
    -1
  )

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    bucketSize: bucketSize(range),
    buckets: buckets.map((bucket) => ({
      label: bucket.label,
      start: bucket.start.toISOString(),
      end: bucket.end.toISOString(),
    })),
    totals: {
      income,
      spending,
      net: income - spending,
      savingsRate:
        income > 0 ? ((income - spending) / income) * 100 : undefined,
      subscriptions,
      transfers,
      incomeChange: getPercentageDifference(
        income,
        sum(before.filter(isIncome))
      ),
      spendingChange: getPercentageDifference(
        spending,
        sum(before.filter(isExpense))
      ),
      subscriptionsChange: getPercentageDifference(
        subscriptions,
        sum(before.filter(isSubscription))
      ),
      transfersChange: getPercentageDifference(
        transfers,
        sum(before.filter(isTransfer))
      ),
    },
    cashFlow,
    averageSpending: spending / Math.max(1, started),
    peakSpending:
      peakIndex === -1
        ? null
        : {
            index: peakIndex,
            label: cashFlow[peakIndex].label,
            amount: cashFlow[peakIndex].spending,
          },
    spendingByCategory: spendingByCategory(
      current.filter(isExpense),
      before.filter(isExpense),
      spending,
      unknownCategory
    ),
    accountFlows: accountFlows(current),
    transferPairs: transferPairs(current.filter(isTransfer)),
    subscriptions: subscriptionSummary(
      current.filter(isSubscription),
      recurring
    ),
    transactions: current.map((t) =>
      toAnalyticsTransaction(t, unknownCategory)
    ),
  }
}

function spendingByCategory(
  expenses: Array<Transaction>,
  previousExpenses: Array<Transaction>,
  total: number,
  unknownCategory: string
): Array<CategoryBreakdown> {
  const previousById = new Map<string | null, number>()
  for (const t of previousExpenses) {
    const id = t.transactionCategory?.id ?? null
    previousById.set(id, (previousById.get(id) ?? 0) + t.amount)
  }

  const byId = new Map<string | null, CategoryBreakdown>()
  for (const t of expenses) {
    const id = t.transactionCategory?.id ?? null
    const entry = byId.get(id) ?? {
      id,
      name: t.transactionCategory?.name ?? unknownCategory,
      amount: 0,
      share: 0,
      count: 0,
      change: undefined,
    }
    entry.amount += t.amount
    entry.count += 1
    byId.set(id, entry)
  }

  return [...byId.values()]
    .map((entry) => ({
      ...entry,
      share: total > 0 ? (entry.amount / total) * 100 : 0,
      change: getPercentageDifference(
        entry.amount,
        previousById.get(entry.id) ?? 0
      ),
    }))
    .sort((a, b) => b.amount - a.amount)
}

function accountFlows(transactions: Array<Transaction>): Array<AccountFlow> {
  const byId = new Map<string, AccountFlow>()
  const flowOf = (id: string, name: string) => {
    const entry = byId.get(id) ?? {
      id,
      name,
      income: 0,
      transfersIn: 0,
      spending: 0,
      transfersOut: 0,
      net: 0,
      count: 0,
    }
    byId.set(id, entry)
    return entry
  }

  for (const t of transactions) {
    if (!t.account) continue
    const source = flowOf(t.account.id, t.account.name)
    source.count += 1
    if (isIncome(t)) {
      source.income += t.amount
    } else if (isExpense(t)) {
      source.spending += t.amount
    } else if (isTransfer(t)) {
      source.transfersOut += t.amount
      if (t.transferredToAccount) {
        const destination = flowOf(
          t.transferredToAccount.id,
          t.transferredToAccount.name
        )
        destination.transfersIn += t.amount
        destination.count += 1
      }
    }
  }

  return [...byId.values()]
    .map((flow) => ({
      ...flow,
      net: flow.income + flow.transfersIn - flow.spending - flow.transfersOut,
    }))
    .sort((a, b) => moved(b) - moved(a))
}

function moved(flow: AccountFlow): number {
  return flow.income + flow.transfersIn + flow.spending + flow.transfersOut
}

function transferPairs(transfers: Array<Transaction>): Array<TransferPair> {
  const byKey = new Map<string, TransferPair>()
  for (const t of transfers) {
    if (!t.account) continue
    const to = t.transferredToAccount ?? null
    const key = `${t.account.id}→${to?.id ?? ""}`
    const pair = byKey.get(key) ?? {
      fromId: t.account.id,
      fromName: t.account.name,
      toId: to?.id ?? null,
      toName: to?.name ?? null,
      amount: 0,
      count: 0,
    }
    pair.amount += t.amount
    pair.count += 1
    byKey.set(key, pair)
  }
  return [...byKey.values()].sort((a, b) => b.amount - a.amount)
}

function subscriptionSummary(
  charges: Array<Transaction>,
  recurring: Array<RecurringTransaction>
): AnalyticsSummary["subscriptions"] {
  const recurringByChargeName = new Map(
    recurring.map((r) => [subscriptionChargeName(r.name), r])
  )

  // `charges` is newest first, so the first charge seen is the last one made.
  const byName = new Map<string, SubscriptionGroup>()
  for (const t of charges) {
    const group = byName.get(t.name)
    if (group) {
      group.amount += t.amount
      group.count += 1
      continue
    }
    const source = recurringByChargeName.get(t.name)
    byName.set(t.name, {
      key: t.name,
      name: source?.name ?? t.name,
      amount: t.amount,
      count: 1,
      lastChargedAt: t.transactionDate,
      recurring: source
        ? {
            id: source.id,
            frequency: source.frequency,
            amount: source.amount,
            nextRunAt: source.nextRunAt,
            isActive: source.isActive,
          }
        : null,
    })
  }

  const active = recurring.filter((r) => r.isActive)
  return {
    groups: [...byName.values()].sort((a, b) => b.amount - a.amount),
    committedMonthly: active.reduce(
      (acc, r) => acc + monthlyEquivalent(r.amount, r.frequency),
      0
    ),
    activeCount: active.length,
  }
}

function toAnalyticsTransaction(
  t: Transaction,
  unknownCategory: string
): AnalyticsTransaction {
  return {
    id: t.id,
    name: t.name,
    amount: t.amount,
    date: t.transactionDate,
    type: t.transactionType,
    accountId: t.account?.id ?? null,
    accountName: t.account?.name ?? null,
    toAccountId: t.transferredToAccount?.id ?? null,
    toAccountName: t.transferredToAccount?.name ?? null,
    categoryId: t.transactionCategory?.id ?? null,
    categoryName: t.transactionCategory?.name ?? unknownCategory,
  }
}

function isSubscription(t: Transaction): boolean {
  return t.transactionType === "subscription"
}

function isTransfer(t: Transaction): boolean {
  return t.transactionType === "transfer"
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
