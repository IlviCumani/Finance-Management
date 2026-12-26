import { describe, it, expect } from "vitest"

import {
  balanceChanges,
  reverseBalanceChanges,
} from "@/lib/transaction/balance"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

describe("balanceChanges", () => {
  it("credits the account for income", () => {
    expect(
      balanceChanges({
        transactionType: TransactionCategoryTypeEnum.INCOME,
        amount: 3000,
        accountId: "acc-1",
      })
    ).toEqual([{ accountId: "acc-1", delta: 3000 }])
  })

  it.each([
    TransactionCategoryTypeEnum.EXPENSE,
    TransactionCategoryTypeEnum.SUBSCRIPTION,
  ])("debits the account for %s", (transactionType) => {
    expect(
      balanceChanges({ transactionType, amount: 50, accountId: "acc-1" })
    ).toEqual([{ accountId: "acc-1", delta: -50 }])
  })

  it("moves a transfer from the source to the destination", () => {
    expect(
      balanceChanges({
        transactionType: TransactionCategoryTypeEnum.TRANSFER,
        amount: 100,
        accountId: "acc-1",
        toAccountId: "acc-2",
      })
    ).toEqual([
      { accountId: "acc-1", delta: -100 },
      { accountId: "acc-2", delta: 100 },
    ])
  })

  it("only debits the source of a transfer without a destination", () => {
    expect(
      balanceChanges({
        transactionType: TransactionCategoryTypeEnum.TRANSFER,
        amount: 100,
        accountId: "acc-1",
        toAccountId: null,
      })
    ).toEqual([{ accountId: "acc-1", delta: -100 }])
  })

  it("nets a transfer to the same account to zero", () => {
    expect(
      balanceChanges({
        transactionType: TransactionCategoryTypeEnum.TRANSFER,
        amount: 100,
        accountId: "acc-1",
        toAccountId: "acc-1",
      })
    ).toEqual([{ accountId: "acc-1", delta: 0 }])
  })
})

describe("reverseBalanceChanges", () => {
  it("negates every delta", () => {
    expect(
      reverseBalanceChanges([
        { accountId: "acc-1", delta: -100 },
        { accountId: "acc-2", delta: 100 },
      ])
    ).toEqual([
      { accountId: "acc-1", delta: 100 },
      { accountId: "acc-2", delta: -100 },
    ])
  })
})
