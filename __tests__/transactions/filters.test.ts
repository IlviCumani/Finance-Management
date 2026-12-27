import { describe, it, expect } from "vitest"

import {
  hasTransactionFilters,
  matchesTransactionFilters,
  parseTransactionFilters,
  transactionsHref,
} from "@/lib/transaction/filters"
import type { Account } from "@/types/account/account-types"
import type { Transaction } from "@/types/transaction/transaction-types"
import { TransactionCategoryTypeEnum as T } from "@/types/transaction-category/transaction-category-types"

// All dates are local time, like date-fns, so the tests pass in any time zone.
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d)
const endOf = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d, 23, 59, 59, 999)

function account(id: string): Account {
  return {
    id,
    userId: "user-123",
    name: id,
    currentBalance: 0,
    currency: "ALL",
    isArchived: false,
    createdAt: "",
    updatedAt: "",
  }
}

function tx(fields: Partial<Transaction>): Transaction {
  return {
    id: "tx-1",
    userId: "user-123",
    account: account("acc-main"),
    transactionCategory: null,
    transferredToAccount: null,
    name: "Netflix Subscription",
    amount: 15,
    transactionDate: at(2026, 3, 4).toISOString(),
    transactionType: T.SUBSCRIPTION,
    createdAt: "",
    updatedAt: "",
    ...fields,
  }
}

describe("parseTransactionFilters", () => {
  it("reads every filter", () => {
    expect(
      parseTransactionFilters({
        from: "2026-03-01",
        to: "2026-03-10",
        account: "acc-main",
        category: "cat-food",
        type: "expense",
        name: " Coffee ",
      })
    ).toEqual({
      from: at(2026, 3, 1),
      to: endOf(2026, 3, 10),
      account: "acc-main",
      category: "cat-food",
      type: "expense",
      name: "Coffee",
    })
  })

  it("drops invalid values and keeps the rest", () => {
    expect(
      parseTransactionFilters({
        from: "yesterday",
        to: "2026-03-10",
        type: "refund",
        account: "",
      })
    ).toEqual({ to: endOf(2026, 3, 10) })
  })

  it("swaps reversed dates and takes the first of repeated params", () => {
    expect(
      parseTransactionFilters({
        from: "2026-03-10",
        to: "2026-03-01",
        account: ["acc-a", "acc-b"],
      })
    ).toEqual({
      from: at(2026, 3, 1),
      to: endOf(2026, 3, 10),
      account: "acc-a",
    })
  })

  it("is empty without params", () => {
    expect(hasTransactionFilters(parseTransactionFilters({}))).toBe(false)
  })
})

describe("matchesTransactionFilters", () => {
  it("matches an account on either side of a transfer", () => {
    const transfer = tx({
      transactionType: T.TRANSFER,
      transferredToAccount: account("acc-savings"),
    })
    expect(matchesTransactionFilters(transfer, { account: "acc-main" })).toBe(
      true
    )
    expect(
      matchesTransactionFilters(transfer, { account: "acc-savings" })
    ).toBe(true)
    expect(matchesTransactionFilters(transfer, { account: "acc-other" })).toBe(
      false
    )
  })

  it("matches the whole name, ignoring case", () => {
    expect(
      matchesTransactionFilters(tx({}), { name: "netflix subscription" })
    ).toBe(true)
    expect(matchesTransactionFilters(tx({}), { name: "Netflix" })).toBe(false)
  })

  it("requires every filter to match", () => {
    expect(
      matchesTransactionFilters(tx({}), {
        type: T.SUBSCRIPTION,
        category: "cat-food",
      })
    ).toBe(false)
  })
})

describe("transactionsHref", () => {
  it("round-trips through the parser", () => {
    const filters = {
      from: at(2026, 3, 1),
      to: endOf(2026, 3, 10),
      type: T.SUBSCRIPTION,
      name: "Netflix Subscription",
    }
    const href = transactionsHref(filters)
    expect(href).toBe(
      "/transactions?from=2026-03-01&to=2026-03-10&type=subscription&name=Netflix+Subscription"
    )
    const params = Object.fromEntries(
      new URL(href, "http://localhost").searchParams
    )
    expect(parseTransactionFilters(params)).toEqual(filters)
  })

  it("links to the whole list without filters", () => {
    expect(transactionsHref({})).toBe("/transactions")
  })
})
