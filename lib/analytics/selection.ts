import type { TransactionFilters } from "@/lib/transaction/filters"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

import type { DateRange } from "./range"
import type { AnalyticsBucket, AnalyticsTransaction } from "./summary"

/** The item clicked on the analytics page, whose details the sheet shows. */
export type Selection =
  | { kind: "category"; id: string | null; name: string }
  | { kind: "account"; id: string; name: string }
  | {
      kind: "transferPair"
      fromId: string
      fromName: string
      toId: string | null
      toName: string | null
    }
  | { kind: "subscription"; key: string; name: string }
  | { kind: "bucket"; index: number; label: string }

export type SelectionDetail = {
  /** The selection's transactions, in the order they were given. */
  transactions: Array<AnalyticsTransaction>
  /** Money that reached the selection: income, and transfers into an account. */
  moneyIn: number
  /** Money that left: spending, and transfers out of an account. */
  moneyOut: number
  largest: AnalyticsTransaction | null
  /** `moneyIn` and `moneyOut` per bucket. */
  series: Array<{ label: string; in: number; out: number }>
}

function isSpending(t: AnalyticsTransaction): boolean {
  return t.type === "expense" || t.type === "subscription"
}

function isWithin(t: AnalyticsTransaction, bucket: AnalyticsBucket): boolean {
  const time = new Date(t.date).getTime()
  return (
    time >= new Date(bucket.start).getTime() &&
    time <= new Date(bucket.end).getTime()
  )
}

/** Whether a transaction belongs to the selection. */
export function matchesSelection(
  t: AnalyticsTransaction,
  selection: Selection,
  buckets: Array<AnalyticsBucket>
): boolean {
  switch (selection.kind) {
    case "category":
      return isSpending(t) && t.categoryId === selection.id
    case "account":
      return t.accountId === selection.id || t.toAccountId === selection.id
    case "transferPair":
      return (
        t.type === "transfer" &&
        t.accountId === selection.fromId &&
        t.toAccountId === selection.toId
      )
    case "subscription":
      return t.type === "subscription" && t.name === selection.key
    case "bucket": {
      const bucket = buckets[selection.index]
      return (
        bucket !== undefined &&
        (t.type === "income" || isSpending(t)) &&
        isWithin(t, bucket)
      )
    }
  }
}

/**
 * Whether a matching transaction brought money in or took it out. A transfer
 * pair counts as money moved out of its source.
 */
export function flowDirection(
  t: AnalyticsTransaction,
  selection: Selection
): "in" | "out" {
  if (t.type === "income") return "in"
  if (
    t.type === "transfer" &&
    selection.kind === "account" &&
    t.toAccountId === selection.id &&
    t.accountId !== selection.id
  ) {
    return "in"
  }
  return "out"
}

export function describeSelection(
  selection: Selection,
  transactions: Array<AnalyticsTransaction>,
  buckets: Array<AnalyticsBucket>
): SelectionDetail {
  const matching = transactions.filter((t) =>
    matchesSelection(t, selection, buckets)
  )

  let moneyIn = 0
  let moneyOut = 0
  let largest: AnalyticsTransaction | null = null
  for (const t of matching) {
    if (flowDirection(t, selection) === "in") moneyIn += t.amount
    else moneyOut += t.amount
    if (!largest || t.amount > largest.amount) largest = t
  }

  return {
    transactions: matching,
    moneyIn,
    moneyOut,
    largest,
    series: buckets.map((bucket) => {
      const point = { label: bucket.label, in: 0, out: 0 }
      for (const t of matching) {
        if (!isWithin(t, bucket)) continue
        point[flowDirection(t, selection)] += t.amount
      }
      return point
    }),
  }
}

/**
 * The transactions-page filters that list the selection's transactions, or
 * `null` when the filters can't express it (spending without a category).
 * A bucket's filters also match the transfers made in it.
 */
export function selectionFilters(
  selection: Selection,
  range: DateRange,
  buckets: Array<AnalyticsBucket>
): TransactionFilters | null {
  const dates = { from: range.from, to: range.to }
  switch (selection.kind) {
    case "category":
      return selection.id === null ? null : { ...dates, category: selection.id }
    case "account":
      return { ...dates, account: selection.id }
    case "transferPair":
      return {
        ...dates,
        type: TransactionCategoryTypeEnum.TRANSFER,
        account: selection.fromId,
      }
    case "subscription":
      return {
        ...dates,
        type: TransactionCategoryTypeEnum.SUBSCRIPTION,
        name: selection.key,
      }
    case "bucket": {
      const bucket = buckets[selection.index]
      return bucket
        ? { from: new Date(bucket.start), to: new Date(bucket.end) }
        : null
    }
  }
}
