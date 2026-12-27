import { describe, it, expect } from "vitest"
import type { BudgetCategory } from "@/types/budget/budget-types"
import type { TransactionCategory } from "@/types/transaction-category/transaction-category-types"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"
import { budgetUtilization } from "@/lib/budget/utilization"

function getUnassignedExpenseCategories(
  transactionCategories: Array<TransactionCategory>,
  budgetCategories: Array<BudgetCategory>
): Array<TransactionCategory> {
  return transactionCategories.filter(
    (category) =>
      category.type === TransactionCategoryTypeEnum.EXPENSE &&
      !budgetCategories.some((budgetCategory) =>
        budgetCategory.transactionCategoryIds.includes(category.id)
      )
  )
}

function buildCategory(
  overrides: Partial<BudgetCategory> = {}
): BudgetCategory {
  return {
    id: "budget-1",
    userId: "user-123",
    name: "Food",
    description: "Food budget",
    amount: 0,
    budgetLimit: 500,
    transactionCategoryIds: ["cat-food"],
    ...overrides,
  }
}

function buildTransactionCategory(
  overrides: Partial<TransactionCategory> = {}
): TransactionCategory {
  return {
    id: "cat-food",
    userId: "user-123",
    name: "Food",
    type: TransactionCategoryTypeEnum.EXPENSE,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    isSystem: false,
    ...overrides,
  }
}

describe("budgetUtilization thresholds", () => {
  it("returns 0% and ok when the limit is zero", () => {
    expect(budgetUtilization(100, 0)).toEqual({
      percent: 0,
      remaining: -100,
      status: "ok",
    })
  })

  it("is ok just below 80%", () => {
    const state = budgetUtilization(399.5, 500)
    expect(state.percent).toBeCloseTo(79.9)
    expect(state.status).toBe("ok")
    expect(state.remaining).toBeCloseTo(100.5)
  })

  it("is near the limit from exactly 80% up to below 100%", () => {
    expect(budgetUtilization(400, 500).status).toBe("near")
    expect(budgetUtilization(499.5, 500).status).toBe("near")
  })

  it("is full at exactly 100%", () => {
    expect(budgetUtilization(500, 500)).toEqual({
      percent: 100,
      remaining: 0,
      status: "full",
    })
  })

  it("is over the limit just above 100%", () => {
    const state = budgetUtilization(500.5, 500)
    expect(state.status).toBe("over")
    expect(state.remaining).toBeCloseTo(-0.5)
  })
})

describe("total budget aggregation", () => {
  const categories = (amounts: Array<number>) =>
    amounts.map((amount, index) =>
      buildCategory({ id: `budget-${index}`, amount })
    )
  const totalSpent = (list: Array<BudgetCategory>) =>
    list.reduce((sum, category) => sum + category.amount, 0)

  it("compares the summed category spend with the total budget", () => {
    const state = budgetUtilization(totalSpent(categories([300, 150])), 2000)
    expect(state.percent).toBeCloseTo(22.5)
    expect(state.remaining).toBe(1550)
    expect(state.status).toBe("ok")
  })

  it("is over the limit when the aggregate exceeds the cap", () => {
    const state = budgetUtilization(totalSpent(categories([600, 500])), 1000)
    expect(state.status).toBe("over")
    expect(state.remaining).toBe(-100)
  })
})

describe("exclusive transaction category assignment", () => {
  it("returns only unassigned expense categories", () => {
    const transactionCategories = [
      buildTransactionCategory({ id: "cat-food", name: "Food" }),
      buildTransactionCategory({
        id: "cat-transport",
        name: "Transport",
      }),
      buildTransactionCategory({
        id: "cat-salary",
        name: "Salary",
        type: TransactionCategoryTypeEnum.INCOME,
      }),
    ]
    const budgetCategories = [
      buildCategory({ transactionCategoryIds: ["cat-food"] }),
    ]

    const available = getUnassignedExpenseCategories(
      transactionCategories,
      budgetCategories
    )

    expect(available).toHaveLength(1)
    expect(available[0].id).toBe("cat-transport")
  })

  it("excludes income and transfer categories from the available pool", () => {
    const transactionCategories = [
      buildTransactionCategory({
        id: "cat-transfer",
        name: "Transfer",
        type: TransactionCategoryTypeEnum.TRANSFER,
      }),
      buildTransactionCategory({
        id: "cat-subscription",
        name: "Subscriptions",
        type: TransactionCategoryTypeEnum.SUBSCRIPTION,
      }),
    ]

    const available = getUnassignedExpenseCategories(transactionCategories, [])
    expect(available).toHaveLength(0)
  })

  it("keeps categories assigned to other budgets unavailable", () => {
    const transactionCategories = [
      buildTransactionCategory({ id: "cat-food" }),
      buildTransactionCategory({ id: "cat-dining", name: "Dining" }),
      buildTransactionCategory({ id: "cat-groceries", name: "Groceries" }),
    ]
    const budgetCategories = [
      buildCategory({ transactionCategoryIds: ["cat-food", "cat-dining"] }),
      buildCategory({
        id: "budget-2",
        transactionCategoryIds: ["cat-groceries"],
      }),
    ]

    const available = getUnassignedExpenseCategories(
      transactionCategories,
      budgetCategories
    )
    expect(available).toHaveLength(0)
  })
})
