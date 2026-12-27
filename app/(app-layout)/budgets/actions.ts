"use server"

import { getTranslations } from "next-intl/server"

import {
  collectAssignedTransactionCategoryIds,
  parseBudgetCategoryFormData,
  validateBudgetCategoryInput,
  type BudgetCategoryValidationMessages,
  type ValidatedBudgetCategoryInput,
} from "@/lib/budget/budget-category-validation"
import { toMutationResult, type MutationResult } from "@/lib/supabase/result"
import { getUserDb, type UserDb } from "@/lib/supabase/user-db"
import type { BudgetCategory_Response } from "@/types/budget/budget-types"
import type { Profile_Response } from "@/types/profile/profile-types"

const PATH = "/budgets"

export async function createBudgetsCategory(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()
  const validation = await validateBudgetCategory(db, formData)
  if (!validation.success) {
    return { error: validation.error }
  }

  return toMutationResult(
    await db.insert("budget_categories", toBudgetCategoryRow(validation.data)),
    PATH
  )
}

export async function updateBudgetsCategory(
  formData: FormData
): Promise<MutationResult> {
  const id = formData.get("id") as string
  const db = await getUserDb()
  const validation = await validateBudgetCategory(db, formData, id)
  if (!validation.success) {
    return { error: validation.error }
  }

  return toMutationResult(
    await db.update(
      "budget_categories",
      id,
      toBudgetCategoryRow(validation.data)
    ),
    PATH
  )
}

export async function deleteBudgetsCategory(
  id: string
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(await db.remove("budget_categories", id), PATH)
}

export async function updateTotalBudget(
  updatedTotalBudget: number
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await db.updateProfile({ total_budget: updatedTotalBudget }),
    PATH
  )
}

function toBudgetCategoryRow(data: ValidatedBudgetCategoryInput) {
  return {
    name: data.name,
    description: data.description,
    budget_limit: data.budgetLimit,
    transaction_category_ids: data.transactionCategoryIds,
  }
}

/**
 * Validates the form against the user's total budget and the categories
 * already linked to their other budgets. `excludeBudgetId` is the budget being
 * edited, whose own categories stay allowed.
 */
async function validateBudgetCategory(
  db: UserDb,
  formData: FormData,
  excludeBudgetId?: string
): Promise<
  | { success: true; data: ValidatedBudgetCategoryInput }
  | { success: false; error: string }
> {
  const [messages, profile, budgets] = await Promise.all([
    getValidationMessages(),
    db
      .selectProfile("total_budget")
      .overrideTypes<
        Pick<Profile_Response, "total_budget">,
        { merge: false }
      >(),
    db
      .select("budget_categories", "id, transaction_category_ids")
      .overrideTypes<
        Array<Pick<BudgetCategory_Response, "id" | "transaction_category_ids">>,
        { merge: false }
      >(),
  ])

  if (profile.error) {
    return { success: false, error: profile.error.message }
  }
  if (budgets.error) {
    return { success: false, error: budgets.error.message }
  }

  return validateBudgetCategoryInput(
    parseBudgetCategoryFormData(formData),
    profile.data?.total_budget ?? 0,
    messages,
    collectAssignedTransactionCategoryIds(budgets.data ?? [], excludeBudgetId)
  )
}

async function getValidationMessages(): Promise<BudgetCategoryValidationMessages> {
  const t = await getTranslations("budgets.validation")

  return {
    nameRequired: t("nameRequired"),
    descriptionRequired: t("descriptionRequired"),
    budgetLimitRequired: t("budgetLimitRequired"),
    budgetLimitWholeNumber: t("budgetLimitWholeNumber"),
    transactionCategoriesRequired: t("transactionCategoriesRequired"),
    budgetLimitMin: t("budgetLimitMin"),
    budgetLimitLessThanTotal: t("budgetLimitLessThanTotal"),
    transactionCategoriesAlreadyAssigned: t(
      "transactionCategoriesAlreadyAssigned"
    ),
  }
}
