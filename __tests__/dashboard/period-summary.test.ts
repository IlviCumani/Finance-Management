import { describe, it, expect } from "vitest"
import { enUS, sq } from "date-fns/locale"

import {
  buildPeriodSummary,
  periodBuckets,
  periodRange,
  previousRange,
  topCategories,
  type CategorySpend,
} from "@/app/(app-layout)/dashboard/period-summary"
import { parsePeriodKey } from "@/app/(app-layout)/dashboard/period"
import type { Account } from "@/types/account/account-types"
import type { Transaction } from "@/types/transaction/transaction-types"
import {
  TransactionCategoryTypeEnum as T,
  type TransactionCategory,
} from "@/types/transaction-category/transaction-category-types"

// All dates are local time, like date-fns, so the tests pass in any time zone.
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)

function account(id: string, name: string, currentBalance: number): Account {
  return {
    id,
    userId: "user-123",
    name,
    currentBalance,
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

const main = account("acc-main", "Main", 1000)
const savings = account("acc-savings", "Savings", 500)
const food = category("cat-food", "Food")
const streaming = category("cat-streaming", "Streaming")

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

// Today is 31 March 2026 at noon. The balances already include every row,
// the future-dated ones too.
const now = at(2026, 3, 31)
const transactions: Array<Transaction> = [
  tx({ transactionType: T.INCOME, amount: 2000 }, at(2026, 3, 5)),
  tx(
    { transactionType: T.EXPENSE, amount: 300, transactionCategory: food },
    at(2026, 3, 10)
  ),
  tx(
    {
      transactionType: T.SUBSCRIPTION,
      amount: 50,
      transactionCategory: streaming,
    },
    at(2026, 3, 15)
  ),
  tx(
    { transactionType: T.TRANSFER, amount: 200, transferredToAccount: savings },
    at(2026, 3, 20)
  ),
  // Later today, so in the future but inside the period.
  tx(
    { transactionType: T.EXPENSE, amount: 999, transactionCategory: food },
    at(2026, 3, 31, 18)
  ),
  // After the period: only the balance history sees it.
  tx(
    { transactionType: T.EXPENSE, amount: 40, transactionCategory: food },
    at(2026, 4, 2)
  ),
  tx(
    { transactionType: T.EXPENSE, amount: 100, transactionCategory: food },
    at(2026, 2, 10)
  ),
  tx({ transactionType: T.INCOME, amount: 1000 }, at(2026, 2, 20)),
]

function summarize(
  key: "month" | "quarter" | "year",
  overrides: Partial<Parameters<typeof buildPeriodSummary>[0]> = {}
) {
  return buildPeriodSummary({
    key,
    now,
    accounts: [main, savings],
    transactions,
    locale: enUS,
    unknownCategory: "Unknown",
    ...overrides,
  })
}

describe("parsePeriodKey", () => {
  it("accepts the three periods and falls back to month", () => {
    expect(parsePeriodKey("quarter")).toBe("quarter")
    expect(parsePeriodKey("year")).toBe("year")
    expect(parsePeriodKey("week")).toBe("month")
    expect(parsePeriodKey(undefined)).toBe("month")
    expect(parsePeriodKey(["year"])).toBe("month")
  })
})

describe("periodRange and previousRange", () => {
  it("covers the current month and the months before it", () => {
    expect(periodRange("month", now)).toEqual({
      from: new Date(2026, 2, 1),
      to: new Date(2026, 2, 31, 23, 59, 59, 999),
    })
    expect(periodRange("quarter", now).from).toEqual(new Date(2026, 0, 1))
    expect(periodRange("year", now).from).toEqual(new Date(2025, 3, 1))
  })

  it("compares with the same days one period earlier, clamped to short months", () => {
    // 31 March moved back one month is the last day of February.
    expect(previousRange("month", now)).toEqual({
      from: new Date(2026, 1, 1),
      to: new Date(2026, 1, 28, 23, 59, 59, 999),
    })
    // In a leap year it is the 29th.
    expect(previousRange("month", at(2024, 3, 31)).to).toEqual(
      new Date(2024, 1, 29, 23, 59, 59, 999)
    )
    expect(previousRange("quarter", now)).toEqual({
      from: new Date(2025, 9, 1),
      to: new Date(2025, 11, 31, 23, 59, 59, 999),
    })
    expect(previousRange("month", at(2026, 3, 10)).to).toEqual(
      new Date(2026, 1, 10, 23, 59, 59, 999)
    )
  })
})

describe("periodBuckets", () => {
  it("has one bucket per day for a month", () => {
    const buckets = periodBuckets("month", periodRange("month", now), enUS)
    expect(buckets).toHaveLength(31)
    expect(buckets[0].label).toBe("1 Mar")
    expect(buckets[30].label).toBe("31 Mar")
  })

  it("has Monday weeks for three months, clamped to the range", () => {
    // 1 January 2026 is a Thursday; 31 March is a Tuesday.
    const buckets = periodBuckets("quarter", periodRange("quarter", now), enUS)
    expect(buckets).toHaveLength(14)
    expect(buckets[0]).toEqual({
      label: "1 Jan",
      start: new Date(2026, 0, 1),
      end: new Date(2026, 0, 4, 23, 59, 59, 999),
    })
    expect(buckets[1].label).toBe("5 Jan")
    expect(buckets[13]).toEqual({
      label: "30 Mar",
      start: new Date(2026, 2, 30),
      end: new Date(2026, 2, 31, 23, 59, 59, 999),
    })
  })

  it("has one bucket per month for a year, labelled in the locale", () => {
    const range = periodRange("year", now)
    const en = periodBuckets("year", range, enUS)
    expect(en).toHaveLength(12)
    expect(en[0].label).toBe("Apr 2025")
    expect(en[11].label).toBe("Mar 2026")

    const al = periodBuckets("year", range, sq)
    expect(al[0].label).toBe("Pri 2025")
    expect(al[10].label).toBe("Shk 2026")
  })
})

describe("buildPeriodSummary", () => {
  it("adds up income and spending, counting subscriptions but not transfers", () => {
    const summary = summarize("month")

    expect(summary.income).toBe(2000)
    // 300 + 50 (subscription) + 999; the 200 transfer and April's 40 are out.
    expect(summary.spending).toBe(1349)
    expect(summary.net).toBe(651)
    expect(summary.savingsRate).toBeCloseTo(32.55)
  })

  it("compares with the same days of the previous month", () => {
    const summary = summarize("month")

    // February: 1000 income, 100 spending.
    expect(summary.incomeChange).toBeCloseTo(100)
    expect(summary.spendingChange).toBeCloseTo(1249)

    // On 10 March only 1–10 February counts: the 1000 income on the 20th
    // is left out, so there is nothing to compare income with.
    const early = summarize("month", { now: at(2026, 3, 10) })
    expect(early.incomeChange).toBeUndefined()
    expect(early.spendingChange).toBeCloseTo(
      ((300 + 50 + 999 - 100) / 100) * 100
    )
  })

  it("hides the change when the previous period had nothing", () => {
    // Nothing happened in October–December 2025.
    const summary = summarize("quarter")
    expect(summary.income).toBe(3000)
    expect(summary.spending).toBe(1449)
    expect(summary.incomeChange).toBeUndefined()
    expect(summary.spendingChange).toBeUndefined()
  })

  it("has cash flow buckets that add up to the totals", () => {
    const summary = summarize("month")
    const byLabel = new Map(summary.cashFlow.map((p) => [p.label, p]))

    expect(byLabel.get("5 Mar")).toEqual({
      label: "5 Mar",
      income: 2000,
      spending: 0,
    })
    expect(byLabel.get("15 Mar")?.spending).toBe(50)
    expect(byLabel.get("20 Mar")).toEqual({
      label: "20 Mar",
      income: 0,
      spending: 0,
    })
    expect(summary.cashFlow.reduce((a, p) => a + p.spending, 0)).toBe(1349)
    expect(summary.cashFlow.reduce((a, p) => a + p.income, 0)).toBe(2000)

    expect(summary.peakSpending).toEqual({ label: "31 Mar", amount: 999 })
    // All 31 days have started by noon on the 31st.
    expect(summary.averageSpending).toBeCloseTo(1349 / 31)
  })

  it("adds up running totals through today, ending at the period totals", () => {
    const summary = summarize("month")
    const byLabel = new Map(summary.runningTotals.map((p) => [p.label, p]))

    expect(summary.runningTotals).toHaveLength(31)
    expect(byLabel.get("4 Mar")).toEqual({
      label: "4 Mar",
      income: 0,
      spending: 0,
    })
    expect(byLabel.get("10 Mar")).toEqual({
      label: "10 Mar",
      income: 2000,
      spending: 300,
    })
    expect(summary.runningTotals.at(-1)).toEqual({
      label: "31 Mar",
      income: 2000,
      spending: 1349,
    })

    // On 10 March the line stops at today...
    const early = summarize("month", {
      now: at(2026, 3, 10),
      transactions: transactions.slice(0, 2),
    })
    expect(early.runningTotals).toHaveLength(10)
    // ...unless a future-dated row comes later, so the end still matches.
    const ahead = summarize("month", { now: at(2026, 3, 10) })
    expect(ahead.runningTotals).toHaveLength(31)
    expect(ahead.runningTotals.at(-1)?.spending).toBe(ahead.spending)
  })

  it("groups spending by category id, with shares of the total", () => {
    const summary = summarize("month")

    expect(summary.spendingByCategory).toEqual([
      expect.objectContaining({ id: "cat-food", name: "Food", amount: 1299 }),
      expect.objectContaining({
        id: "cat-streaming",
        name: "Streaming",
        amount: 50,
      }),
    ])
    expect(summary.spendingByCategory[0].share).toBeCloseTo((1299 / 1349) * 100)
    const shares = summary.spendingByCategory.reduce((a, c) => a + c.share, 0)
    expect(shares).toBeCloseTo(100)
  })

  it("keeps two categories with the same name apart", () => {
    const other = category("cat-food-2", "Food")
    const summary = summarize("month", {
      transactions: [
        tx(
          { transactionType: T.EXPENSE, amount: 10, transactionCategory: food },
          at(2026, 3, 2)
        ),
        tx(
          { transactionType: T.EXPENSE, amount: 5, transactionCategory: other },
          at(2026, 3, 3)
        ),
        tx({ transactionType: T.EXPENSE, amount: 1 }, at(2026, 3, 4)),
      ],
    })

    expect(
      summary.spendingByCategory.map((c) => [c.id, c.name, c.amount])
    ).toEqual([
      ["cat-food", "Food", 10],
      ["cat-food-2", "Food", 5],
      [null, "Unknown", 1],
    ])
  })

  it("rebuilds past balances by undoing later transactions", () => {
    const summary = summarize("month")

    // Before 1 March: undo April's 40, the 999, the transfer, 50, 300 and
    // the 2000 income. Main: 1000 + 40 + 999 + 200 + 50 + 300 - 2000 = 589.
    // Savings: 500 - 200 = 300.
    expect(summary.balance).toBe(1500)
    expect(summary.balanceAtStart).toBe(889)
    expect(summary.balanceChange).toBeCloseTo((611 / 889) * 100)

    const points = new Map(
      summary.balanceTrend.points.map((p) => [p.label, p.balances])
    )
    expect(summary.balanceTrend.points).toHaveLength(31)
    // End of 31 March: only April's expense is undone.
    expect(points.get("31 Mar")).toEqual({
      "acc-main": 1040,
      "acc-savings": 500,
    })
    // End of 20 March: the transfer that day still counts.
    expect(points.get("20 Mar")).toEqual({
      "acc-main": 2039,
      "acc-savings": 500,
    })
    expect(points.get("19 Mar")).toEqual({
      "acc-main": 2239,
      "acc-savings": 300,
    })
    expect(points.get("1 Mar")).toEqual({
      "acc-main": 589,
      "acc-savings": 300,
    })
  })

  it("only debits the source of a transfer without a destination", () => {
    const summary = summarize("month", {
      accounts: [account("a", "A", 100), account("b", "B", 100)],
      transactions: [
        tx(
          {
            transactionType: T.TRANSFER,
            amount: 30,
            account: account("a", "A", 100),
          },
          at(2026, 3, 15)
        ),
      ],
    })

    expect(summary.balanceTrend.points[0].balances).toEqual({ a: 130, b: 100 })
  })

  it("stops the balance trend at today and numbers repeated names", () => {
    const summary = summarize("month", {
      now: at(2026, 3, 10),
      accounts: [
        account("c1", "Cash", 10),
        account("c2", "Cash", 20),
        account("empty", "Empty", 0),
      ],
      transactions: [],
    })

    expect(summary.balanceTrend.points).toHaveLength(10)
    expect(summary.balanceTrend.accounts).toEqual([
      { id: "c1", label: "Cash" },
      { id: "c2", label: "Cash (2)" },
    ])
    // The cash flow still covers the whole month.
    expect(summary.cashFlow).toHaveLength(31)
  })

  it("has no savings rate, peak or comparison without data", () => {
    const summary = summarize("year", { transactions: [] })

    expect(summary.income).toBe(0)
    expect(summary.savingsRate).toBeUndefined()
    expect(summary.peakSpending).toBeNull()
    expect(summary.averageSpending).toBe(0)
    expect(summary.spendingByCategory).toEqual([])
    expect(summary.balanceChange).toBe(0)
  })

  it("counts a negative starting balance as a rise when it goes up", () => {
    // Overdrawn by 100 before March, 50 income since.
    const summary = summarize("month", {
      accounts: [account("a", "A", -50)],
      transactions: [
        tx(
          {
            transactionType: T.INCOME,
            amount: 50,
            account: account("a", "A", -50),
          },
          at(2026, 3, 5)
        ),
      ],
    })

    expect(summary.balanceAtStart).toBe(-100)
    expect(summary.balanceChange).toBeCloseTo(50)
  })
})

describe("topCategories", () => {
  const list: Array<CategorySpend> = [70, 60, 50, 40, 30, 20, 10].map(
    (amount, index) => ({
      id: `c${index}`,
      name: `C${index}`,
      amount,
      share: (amount / 280) * 100,
    })
  )

  it("keeps the list when it fits", () => {
    expect(topCategories(list.slice(0, 5), 5, "Other")).toHaveLength(5)
  })

  it("groups everything past the first four as Other", () => {
    const top = topCategories(list, 5, "Other")

    expect(top.map((c) => c.name)).toEqual(["C0", "C1", "C2", "C3", "Other"])
    expect(top[4]).toEqual({
      id: null,
      name: "Other",
      amount: 60,
      share: expect.closeTo((60 / 280) * 100),
    })
  })
})
