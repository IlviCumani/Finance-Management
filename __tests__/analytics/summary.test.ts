import { describe, it, expect } from "vitest"
import { enUS } from "date-fns/locale"

import { previousRange, toRange } from "@/lib/analytics/range"
import {
  describeSelection,
  selectionFilters,
  type Selection,
} from "@/lib/analytics/selection"
import {
  buildAnalyticsSummary,
  monthlyEquivalent,
} from "@/lib/analytics/summary"
import type { Account } from "@/types/account/account-types"
import type { RecurringTransaction } from "@/types/recurring-transactions/recurring-transactions-type"
import type { Transaction } from "@/types/transaction/transaction-types"
import {
  TransactionCategoryTypeEnum as T,
  type TransactionCategory,
} from "@/types/transaction-category/transaction-category-types"

// All dates are local time, like date-fns, so the tests pass in any time zone.
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)

function account(id: string, name: string): Account {
  return {
    id,
    userId: "user-123",
    name,
    currentBalance: 0,
    currency: "ALL",
    isArchived: false,
    createdAt: "",
    updatedAt: "",
  }
}

function category(id: string, name: string): TransactionCategory {
  return {
    id,
    userId: "user-123",
    name,
    type: T.EXPENSE,
    createdAt: "",
    updatedAt: "",
    isSystem: false,
  }
}

function recurring(
  name: string,
  amount: number,
  frequency: RecurringTransaction["frequency"],
  isActive = true
): RecurringTransaction {
  return {
    id: `rt-${name}`,
    userId: "user-123",
    account: main,
    name,
    amount,
    frequency,
    nextRunAt: "2026-04-04T00:00:00.000Z",
    lastRunAt: "",
    isActive,
    autoExecute: false,
    createdAt: "",
    updatedAt: "",
  }
}

const main = account("acc-main", "Main")
const savings = account("acc-savings", "Savings")
const food = category("cat-food", "Food")
const fun = category("cat-fun", "Fun")
const subs = category("cat-subs", "Subscriptions")

let nextId = 1
function tx(
  fields: Partial<Transaction> & Pick<Transaction, "transactionType">,
  date: Date
): Transaction {
  return {
    id: `tx-${nextId++}`,
    userId: "user-123",
    account: main,
    transactionCategory: null,
    transferredToAccount: null,
    name: "Row",
    amount: 0,
    createdAt: "",
    updatedAt: "",
    ...fields,
    transactionDate: date.toISOString(),
  }
}

// The range is 1–10 March 2026, so the previous range is 19–28 February.
const range = toRange(at(2026, 3, 1), at(2026, 3, 10))
const previous = previousRange(range)
const now = at(2026, 3, 10)

const netflix = (date: Date) =>
  tx(
    {
      transactionType: T.SUBSCRIPTION,
      amount: 15,
      name: "Netflix Subscription",
      transactionCategory: subs,
    },
    date
  )

const transfer = tx(
  {
    transactionType: T.TRANSFER,
    amount: 300,
    transferredToAccount: savings,
  },
  at(2026, 3, 7)
)
const transferNowhere = tx(
  { transactionType: T.TRANSFER, amount: 40, account: savings },
  at(2026, 3, 8)
)

const transactions: Array<Transaction> = [
  tx({ transactionType: T.INCOME, amount: 1000 }, at(2026, 3, 2)),
  tx(
    { transactionType: T.EXPENSE, amount: 200, transactionCategory: food },
    at(2026, 3, 3)
  ),
  tx(
    { transactionType: T.EXPENSE, amount: 100, transactionCategory: food },
    at(2026, 3, 5)
  ),
  tx(
    {
      transactionType: T.EXPENSE,
      amount: 50,
      transactionCategory: fun,
      account: savings,
    },
    at(2026, 3, 5)
  ),
  netflix(at(2026, 3, 4)),
  netflix(at(2026, 3, 9)),
  tx(
    {
      transactionType: T.SUBSCRIPTION,
      amount: 25,
      name: "Old Gym Subscription",
      transactionCategory: subs,
    },
    at(2026, 3, 6)
  ),
  transfer,
  transferNowhere,
  // After the range: ignored.
  tx({ transactionType: T.INCOME, amount: 999 }, at(2026, 3, 11)),
  // The previous range.
  tx({ transactionType: T.INCOME, amount: 500 }, at(2026, 2, 20)),
  tx(
    { transactionType: T.EXPENSE, amount: 150, transactionCategory: food },
    at(2026, 2, 21)
  ),
  netflix(at(2026, 2, 22)),
]

const summary = buildAnalyticsSummary({
  range,
  previous,
  now,
  transactions,
  recurring: [
    recurring("Netflix", 15, "monthly"),
    recurring("Spotify", 120, "yearly"),
    recurring("Gym", 10, "weekly", false),
  ],
  locale: enUS,
  unknownCategory: "Unknown",
})

describe("buildAnalyticsSummary totals", () => {
  it("adds up the range by type", () => {
    expect(summary.totals).toMatchObject({
      income: 1000,
      spending: 405, // 200 + 100 + 50 + 15 + 15 + 25
      net: 595,
      savingsRate: 59.5,
      subscriptions: 55,
      transfers: 340,
    })
  })

  it("compares with the previous range", () => {
    expect(summary.totals.incomeChange).toBe(100) // 500 → 1000
    // 165 (150 + 15) → 405
    expect(summary.totals.spendingChange).toBeCloseTo((240 / 165) * 100)
    expect(summary.totals.subscriptionsChange).toBeCloseTo((40 / 15) * 100)
    // No transfers before: nothing to compare with.
    expect(summary.totals.transfersChange).toBeUndefined()
  })

  it("lists the range's transactions newest first", () => {
    expect(summary.transactions).toHaveLength(9)
    expect(summary.transactions[0].name).toBe("Netflix Subscription")
    expect(summary.transactions[0].date).toBe(at(2026, 3, 9).toISOString())
  })
})

describe("buildAnalyticsSummary cash flow", () => {
  it("has one point per day and finds the peak", () => {
    expect(summary.bucketSize).toBe("day")
    expect(summary.cashFlow).toHaveLength(10)
    expect(summary.cashFlow[4]).toEqual({
      label: "5 Mar",
      income: 0,
      spending: 150,
    })
    expect(summary.peakSpending).toEqual({
      index: 2,
      label: "3 Mar",
      amount: 200,
    })
    expect(summary.averageSpending).toBe(40.5)
  })
})

describe("buildAnalyticsSummary categories", () => {
  it("ranks spending by category with shares, counts and changes", () => {
    expect(summary.spendingByCategory).toEqual([
      {
        id: "cat-food",
        name: "Food",
        amount: 300,
        share: (300 / 405) * 100,
        count: 2,
        change: 100,
      },
      {
        id: "cat-subs",
        name: "Subscriptions",
        amount: 55,
        share: (55 / 405) * 100,
        count: 3,
        change: (40 / 15) * 100,
      },
      {
        id: "cat-fun",
        name: "Fun",
        amount: 50,
        share: (50 / 405) * 100,
        count: 1,
        change: undefined,
      },
    ])
  })
})

describe("buildAnalyticsSummary accounts and transfers", () => {
  it("counts transfers on both sides of an account flow", () => {
    expect(summary.accountFlows).toEqual([
      {
        id: "acc-main",
        name: "Main",
        income: 1000,
        transfersIn: 0,
        spending: 355,
        transfersOut: 300,
        net: 345,
        count: 7,
      },
      {
        id: "acc-savings",
        name: "Savings",
        income: 0,
        transfersIn: 300,
        spending: 50,
        transfersOut: 40,
        net: 210,
        count: 3,
      },
    ])
  })

  it("groups transfers by source and destination", () => {
    expect(summary.transferPairs).toEqual([
      {
        fromId: "acc-main",
        fromName: "Main",
        toId: "acc-savings",
        toName: "Savings",
        amount: 300,
        count: 1,
      },
      {
        fromId: "acc-savings",
        fromName: "Savings",
        toId: null,
        toName: null,
        amount: 40,
        count: 1,
      },
    ])
  })
})

describe("buildAnalyticsSummary subscriptions", () => {
  it("groups charges by name and links the recurring transaction", () => {
    expect(summary.subscriptions.groups).toEqual([
      {
        key: "Netflix Subscription",
        name: "Netflix",
        amount: 30,
        count: 2,
        lastChargedAt: at(2026, 3, 9).toISOString(),
        recurring: {
          id: "rt-Netflix",
          frequency: "monthly",
          amount: 15,
          nextRunAt: "2026-04-04T00:00:00.000Z",
          isActive: true,
        },
      },
      {
        key: "Old Gym Subscription",
        name: "Old Gym Subscription",
        amount: 25,
        count: 1,
        lastChargedAt: at(2026, 3, 6).toISOString(),
        recurring: null,
      },
    ])
  })

  it("adds up the monthly cost of active recurring transactions", () => {
    // Netflix 15 a month, Spotify 120 a year = 10 a month; Gym is paused.
    expect(summary.subscriptions.committedMonthly).toBe(25)
    expect(summary.subscriptions.activeCount).toBe(2)
  })
})

describe("monthlyEquivalent", () => {
  it.each([
    ["daily", 365],
    ["weekly", 52],
    ["monthly", 12],
    ["quarterly", 4],
    ["yearly", 1],
  ] as const)("spreads a %s charge of 12 over a month", (frequency, cost) => {
    expect(monthlyEquivalent(12, frequency)).toBeCloseTo(cost)
  })
})

describe("describeSelection", () => {
  const detail = (selection: Selection) =>
    describeSelection(selection, summary.transactions, summary.buckets)

  it("counts transfers into an account as money in", () => {
    const savingsDetail = detail({
      kind: "account",
      id: "acc-savings",
      name: "Savings",
    })
    expect(savingsDetail.transactions).toHaveLength(3)
    expect(savingsDetail.moneyIn).toBe(300)
    expect(savingsDetail.moneyOut).toBe(90) // 50 spent + 40 transferred out
    expect(savingsDetail.largest?.id).toBe(transfer.id)
  })

  it("spreads a category over the buckets", () => {
    const foodDetail = detail({
      kind: "category",
      id: "cat-food",
      name: "Food",
    })
    expect(foodDetail.moneyOut).toBe(300)
    expect(foodDetail.series[2]).toEqual({ label: "3 Mar", in: 0, out: 200 })
    expect(foodDetail.series[4]).toEqual({ label: "5 Mar", in: 0, out: 100 })
  })

  it("matches a transfer pair without a destination", () => {
    const pair = detail({
      kind: "transferPair",
      fromId: "acc-savings",
      fromName: "Savings",
      toId: null,
      toName: null,
    })
    expect(pair.transactions.map((t) => t.id)).toEqual([transferNowhere.id])
  })

  it("matches a bucket's income and spending, not its transfers", () => {
    expect(detail({ kind: "bucket", index: 4, label: "5 Mar" }).moneyOut).toBe(
      150
    )
    expect(
      detail({ kind: "bucket", index: 6, label: "7 Mar" }).transactions
    ).toHaveLength(0)
  })

  it("matches a subscription's charges by name", () => {
    const charges = detail({
      kind: "subscription",
      key: "Netflix Subscription",
      name: "Netflix",
    })
    expect(charges.transactions).toHaveLength(2)
    expect(charges.moneyOut).toBe(30)
  })
})

describe("selectionFilters", () => {
  it("can't express spending without a category", () => {
    expect(
      selectionFilters(
        { kind: "category", id: null, name: "Unknown" },
        range,
        summary.buckets
      )
    ).toBeNull()
  })

  it("filters subscriptions by type and name", () => {
    expect(
      selectionFilters(
        { kind: "subscription", key: "Netflix Subscription", name: "Netflix" },
        range,
        summary.buckets
      )
    ).toEqual({
      from: range.from,
      to: range.to,
      type: "subscription",
      name: "Netflix Subscription",
    })
  })

  it("limits a bucket to its own days", () => {
    expect(
      selectionFilters(
        { kind: "bucket", index: 4, label: "5 Mar" },
        range,
        summary.buckets
      )
    ).toEqual({
      from: at(2026, 3, 5, 0),
      to: new Date(2026, 2, 5, 23, 59, 59, 999),
    })
  })
})
