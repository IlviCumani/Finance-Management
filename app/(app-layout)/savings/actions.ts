"use server"

import { revalidatePath } from "next/cache"
import { getTranslations } from "next-intl/server"

import { formatCurrency } from "@/lib/format/number-format"
import { availableBalance } from "@/lib/saving-goal/progress"
import {
  checkGoalEdit,
  checkRelease,
  checkReserve,
  createAllocationSchema,
  createCompletionSchema,
  createImagePathsSchema,
  createSavingGoalSchema,
  parseAllocationFormData,
  parseCompletionFormData,
  parseImagePathsFormData,
  parseSavingGoalFormData,
  toDateOnly,
  validate,
  type SavingGoalValidationMessages,
  type SavingRuleViolation,
} from "@/lib/saving-goal/saving-goal-validation"
import { completeGoal } from "@/lib/supabase/mutations/saving-goal"
import {
  deleteWithGoalImages,
  setGoalImages,
} from "@/lib/supabase/mutations/saving-goal-images"
import {
  getAccountFunds,
  getSavingGoalRow,
  type AccountFunds,
} from "@/lib/supabase/queries/saving-goal"
import {
  toMutationResult,
  type MutationResult,
  type WriteOutcome,
} from "@/lib/supabase/result"
import { getUserDb, type UserDb } from "@/lib/supabase/user-db"
import {
  AllocationType,
  SavingGoalStatus,
  type SavingGoal_Response,
} from "@/types/saving-goal/saving-goal-types"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

const PATH = "/savings"

/**
 * Creates a goal with its starting amount and images. `imagePaths` (repeated)
 * are files the browser already uploaded to the user's folder, in display
 * order.
 */
export async function createSavingGoal(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()
  const t = await getTranslations("savings.validation")
  const input = validate(
    createSavingGoalSchema(validationMessages(t), "create"),
    parseSavingGoalFormData(formData)
  )
  if (!input.success) {
    return { error: input.error }
  }
  const imagePaths = validate(
    createImagePathsSchema(validationMessages(t)),
    parseImagePathsFormData(formData)
  )
  if (!imagePaths.success) {
    return { error: imagePaths.error }
  }

  const funds = await getAccountFunds(db, input.data.accountId)
  if (funds.error) {
    return { error: funds.error }
  }
  if (!funds.data) {
    return { error: t("accountNotFound") }
  }

  const targetAmount = Number(input.data.targetAmount)
  const initialAmount = Number(input.data.initialAmount || 0)
  if (initialAmount > 0) {
    const violation = checkReserve({
      amount: initialAmount,
      available: availableBalance(funds.data.balance, funds.data.reserved),
      remaining: targetAmount,
    })
    if (violation) {
      return { error: violationMessage(t, violation, funds.data) }
    }
  }

  const id = crypto.randomUUID()
  const created = await db.insert("saving_goals", {
    id,
    account_id: input.data.accountId,
    title: input.data.title,
    description: input.data.description || null,
    target_amount: targetAmount,
    target_date: toDateOnly(input.data.targetDate) || null,
  })
  if (created.error) {
    return toMutationResult(created, PATH)
  }

  const filled = await fillNewGoal(db, id, initialAmount, imagePaths.data)
  if (filled.error) {
    // Don't leave a goal behind without the money or images the user added.
    // Deleting it also deletes any allocation or image rows already written.
    await db.remove("saving_goals", id)
  }
  return toMutationResult(filled, PATH)
}

/**
 * Updates an active goal. `imagePaths` (repeated) is the full list of its
 * images in display order: paths it doesn't have yet must already be
 * uploaded, and images left out are deleted.
 */
export async function updateSavingGoal(
  formData: FormData
): Promise<MutationResult> {
  const id = String(formData.get("id") ?? "")
  const db = await getUserDb()
  const t = await getTranslations("savings.validation")
  const input = validate(
    createSavingGoalSchema(validationMessages(t), "edit"),
    parseSavingGoalFormData(formData)
  )
  if (!input.success) {
    return { error: input.error }
  }
  const imagePaths = validate(
    createImagePathsSchema(validationMessages(t)),
    parseImagePathsFormData(formData)
  )
  if (!imagePaths.success) {
    return { error: imagePaths.error }
  }

  const loaded = await loadGoal(db, id, t)
  if ("error" in loaded) {
    return { error: loaded.error }
  }
  const { goal, funds } = loaded

  const violation = checkGoalEdit(
    {
      status: goal.status,
      accountId: goal.account_id,
      savedAmount: funds?.savedByGoal.get(goal.id) ?? 0,
    },
    {
      targetAmount: Number(input.data.targetAmount),
      accountId: input.data.accountId,
    }
  )
  if (violation) {
    return { error: violationMessage(t, violation, funds) }
  }

  if (input.data.accountId !== goal.account_id) {
    const newAccount = await getAccountFunds(db, input.data.accountId)
    if (newAccount.error) {
      return { error: newAccount.error }
    }
    if (!newAccount.data) {
      return { error: t("accountNotFound") }
    }
  }

  const images = await setGoalImages(db, id, imagePaths.data)
  if (images.error) {
    return toMutationResult(images, PATH)
  }

  return toMutationResult(
    await db.update("saving_goals", id, {
      account_id: input.data.accountId,
      title: input.data.title,
      description: input.data.description || null,
      target_amount: Number(input.data.targetAmount),
      target_date: toDateOnly(input.data.targetDate) || null,
    }),
    PATH
  )
}

/**
 * Deletes a goal with its allocations and images, files included. A purchase
 * it recorded is kept.
 */
export async function deleteSavingGoal(id: string): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await deleteWithGoalImages(db, [id], () => db.remove("saving_goals", id)),
    PATH
  )
}

/** Sets money aside for a goal. The account's balance doesn't change. */
export async function reserveSavingGoalFunds(
  formData: FormData
): Promise<MutationResult> {
  return recordAllocation(formData, AllocationType.RESERVE)
}

/** Gives money set aside for a goal back to the account's available amount. */
export async function releaseSavingGoalFunds(
  formData: FormData
): Promise<MutationResult> {
  return recordAllocation(formData, AllocationType.RELEASE)
}

/**
 * Marks a goal as purchased, at any progress, and records the price as an
 * expense on the goal's account.
 */
export async function completeSavingGoal(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()
  const t = await getTranslations("savings.validation")
  const input = validate(
    createCompletionSchema(validationMessages(t)),
    parseCompletionFormData(formData)
  )
  if (!input.success) {
    return { error: input.error }
  }

  const [goal, category] = await Promise.all([
    getSavingGoalRow(db, String(formData.get("goalId") ?? "")),
    db
      .select("transaction_categories", "id, type")
      .eq("id", input.data.transactionCategoryId)
      .maybeSingle()
      .overrideTypes<{ id: string; type: string } | null, { merge: false }>(),
  ])
  if (goal.error) {
    return { error: goal.error }
  }
  if (!goal.data) {
    return { error: t("goalNotFound") }
  }
  if (goal.data.status !== SavingGoalStatus.ACTIVE) {
    return { error: t("goalNotActive") }
  }
  if (category.error) {
    return { error: category.error.message }
  }
  if (category.data?.type !== TransactionCategoryTypeEnum.EXPENSE) {
    return { error: t("transactionCategoryInvalid") }
  }

  const result = toMutationResult(
    await completeGoal(db, goal.data, {
      amount: Number(input.data.amount),
      transactionCategoryId: input.data.transactionCategoryId,
      transactionDate: input.data.transactionDate.toISOString(),
    }),
    PATH
  )
  if (result.success) {
    revalidatePath("/transactions")
    revalidatePath("/accounts")
    revalidatePath("/dashboard")
  }
  return result
}

/** Writes a new goal's starting amount and images. */
async function fillNewGoal(
  db: UserDb,
  goalId: string,
  initialAmount: number,
  imagePaths: Array<string>
): Promise<WriteOutcome> {
  if (initialAmount > 0) {
    const reserved = await db.insert("saving_goal_allocations", {
      saving_goal_id: goalId,
      amount: initialAmount,
      type: AllocationType.RESERVE,
      note: null,
    })
    if (reserved.error) return reserved
  }
  if (imagePaths.length > 0) {
    return setGoalImages(db, goalId, imagePaths)
  }
  return { error: null }
}

async function recordAllocation(
  formData: FormData,
  type: AllocationType
): Promise<MutationResult> {
  const goalId = String(formData.get("goalId") ?? "")
  const db = await getUserDb()
  const t = await getTranslations("savings.validation")
  const input = validate(
    createAllocationSchema(validationMessages(t)),
    parseAllocationFormData(formData)
  )
  if (!input.success) {
    return { error: input.error }
  }

  const loaded = await loadGoal(db, goalId, t)
  if ("error" in loaded) {
    return { error: loaded.error }
  }
  const { goal, funds } = loaded
  if (goal.status !== SavingGoalStatus.ACTIVE) {
    return { error: t("goalNotActive") }
  }
  if (!funds) {
    return { error: t("accountNotFound") }
  }

  const amount = Number(input.data.amount)
  const saved = funds.savedByGoal.get(goal.id) ?? 0
  const violation =
    type === AllocationType.RESERVE
      ? checkReserve({
          amount,
          available: availableBalance(funds.balance, funds.reserved),
          remaining: goal.target_amount - saved,
        })
      : checkRelease({ amount, saved })
  if (violation) {
    return { error: violationMessage(t, violation, funds) }
  }

  return toMutationResult(
    await db.insert("saving_goal_allocations", {
      saving_goal_id: goal.id,
      amount,
      type,
      note: input.data.note.trim() || null,
    }),
    PATH
  )
}

/** The goal and its account's funds, which are `null` if the account is gone. */
async function loadGoal(
  db: UserDb,
  id: string,
  t: Translator
): Promise<
  { goal: SavingGoal_Response; funds: AccountFunds | null } | { error: string }
> {
  const goal = await getSavingGoalRow(db, id)
  if (goal.error) {
    return { error: goal.error }
  }
  if (!goal.data) {
    return { error: t("goalNotFound") }
  }

  const funds = await getAccountFunds(db, goal.data.account_id)
  if (funds.error) {
    return { error: funds.error }
  }
  return { goal: goal.data, funds: funds.data ?? null }
}

type Translator = Awaited<ReturnType<typeof getTranslations>>

function violationMessage(
  t: Translator,
  violation: SavingRuleViolation,
  funds: AccountFunds | null
): string {
  if (!("amount" in violation)) {
    return t(violation.reason)
  }
  return t(violation.reason, {
    amount: formatCurrency(violation.amount, funds?.currency),
  })
}

function validationMessages(t: Translator): SavingGoalValidationMessages {
  return {
    titleRequired: t("titleRequired"),
    amountRequired: t("amountRequired"),
    amountWholeNumber: t("amountWholeNumber"),
    amountMin: t("amountMin"),
    accountRequired: t("accountRequired"),
    targetDatePast: t("targetDatePast"),
    transactionCategoryRequired: t("transactionCategoryRequired"),
    transactionDateRequired: t("transactionDateRequired"),
    transactionDateFuture: t("transactionDateFuture"),
    tooManyImages: t("tooManyImages"),
  }
}
