import { getTranslations } from "next-intl/server"

import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"
import {
  SavingGoalStatus,
  type SavingGoal_Response,
} from "@/types/saving-goal/saving-goal-types"

import type { WriteOutcome } from "../result"
import type { UserDb } from "../user-db"
import { insertTransaction } from "./transaction"

export type GoalPurchase = {
  /** The price actually paid, which can differ from the target. */
  amount: number
  transactionCategoryId: string
  transactionDate: string
}

/**
 * Marks an active goal as purchased and records the purchase as an expense
 * on the goal's account, which is when its balance finally goes down.
 *
 * The status changes first, and only if the goal is still active, so a
 * second submit can't charge twice. If recording the expense fails, the goal
 * goes back to active.
 */
export async function completeGoal(
  db: UserDb,
  goal: Pick<
    SavingGoal_Response,
    "id" | "title" | "description" | "account_id"
  >,
  purchase: GoalPurchase
): Promise<WriteOutcome> {
  const marked = await db
    .update("saving_goals", goal.id, {
      status: SavingGoalStatus.COMPLETED,
      completed_at: new Date().toISOString(),
    })
    .eq("status", SavingGoalStatus.ACTIVE)
    .select("id")
    .overrideTypes<Array<{ id: string }>, { merge: false }>()

  if (marked.error) {
    return { error: marked.error }
  }
  if (marked.data.length === 0) {
    const t = await getTranslations("savings.validation")
    return { error: { message: t("goalNotActive") } }
  }

  const recorded = await insertTransaction(db, {
    name: goal.title,
    description: goal.description ?? "",
    amount: purchase.amount,
    accountId: goal.account_id,
    toAccountId: null,
    transactionCategoryId: purchase.transactionCategoryId,
    transactionDate: purchase.transactionDate,
    transactionType: TransactionCategoryTypeEnum.EXPENSE,
  })

  if (recorded.error) {
    await db.update("saving_goals", goal.id, {
      status: SavingGoalStatus.ACTIVE,
      completed_at: null,
    })
  }
  return recorded
}
