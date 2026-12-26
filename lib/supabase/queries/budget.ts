import { endOfMonth, startOfMonth } from "date-fns"

import { normalizeTransactionCategoryIds } from "@/lib/budget/budget-category-validation"
import type {
  BudgetCategory,
  BudgetCategory_Response,
} from "@/types/budget/budget-types"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"
import { listTransactions } from "./transaction"

/**
 * The user's budget categories, newest first. `amount` is this month's spend:
 * the sum of `expense` transactions in the linked categories. It is never stored.
 */
export async function listBudgetCategories(): Promise<
  QueryResult<Array<BudgetCategory>>
> {
  const db = await getUserDb()
  const { data, error } = await db
    .select("budget_categories")
    .order("created_at", { ascending: false })
    .overrideTypes<Array<BudgetCategory_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  const now = new Date()
  const transactions = await listTransactions({
    from: startOfMonth(now),
    to: endOfMonth(now),
  })

  if (transactions.error) {
    return { error: transactions.error }
  }

  const expenses = (transactions.data ?? []).filter(
    (transaction) =>
      transaction.transactionType === TransactionCategoryTypeEnum.EXPENSE
  )

  return {
    data: data.map((row) => {
      const transactionCategoryIds = normalizeTransactionCategoryIds(
        row.transaction_category_ids
      )
      const amount = expenses
        .filter(
          (transaction) =>
            transaction.transactionCategory &&
            transactionCategoryIds.includes(transaction.transactionCategory.id)
        )
        .reduce((sum, transaction) => sum + transaction.amount, 0)

      return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        description: row.description,
        amount,
        budgetLimit: row.budget_limit,
        transactionCategoryIds,
      }
    }),
  }
}
