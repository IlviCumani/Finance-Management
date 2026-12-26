"use server"

import { startOfDay } from "date-fns"
import { getTranslations } from "next-intl/server"

import { toMutationResult, type MutationResult } from "@/lib/supabase/result"
import { getUserDb } from "@/lib/supabase/user-db"

const PATH = "/recurring-transactions"

type RecurringTransactionColumns = {
  name: string
  description: string
  amount: number
  frequency: string
  account_id: string
  next_run_at: string
}

export async function createRecurringTransaction(
  formData: FormData
): Promise<MutationResult> {
  const values = await parseRecurringTransactionForm(formData)
  if ("error" in values) {
    return values
  }

  const db = await getUserDb()

  return toMutationResult(
    await db.insert("recurring_transactions", {
      ...values,
      last_run_at: null,
      is_active: true,
      auto_execute: false,
    }),
    PATH
  )
}

export async function updateRecurringTransaction(
  formData: FormData
): Promise<MutationResult> {
  const values = await parseRecurringTransactionForm(formData)
  if ("error" in values) {
    return values
  }

  const db = await getUserDb()

  return toMutationResult(
    await db.update("recurring_transactions", formData.get("id") as string, {
      ...values,
      is_active: formData.get("isActive") === "true",
    }),
    PATH
  )
}

export async function deleteRecurringTransaction(
  id: string
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(await db.remove("recurring_transactions", id), PATH)
}

/** The columns the create and update forms share, or why they are invalid. */
async function parseRecurringTransactionForm(
  formData: FormData
): Promise<RecurringTransactionColumns | { error: string }> {
  const paymentDate = new Date(formData.get("paymentDate") as string)

  // Written as "not today or later" so that an invalid date is rejected too.
  if (!(startOfDay(paymentDate) >= startOfDay(new Date()))) {
    const t = await getTranslations("recurringTransactions.validation")
    return { error: t("paymentDateFuture") }
  }

  return {
    name: formData.get("name") as string,
    description: formData.get("description") as string,
    amount: Number(formData.get("amount")),
    frequency: formData.get("frequency") as string,
    account_id: formData.get("accountId") as string,
    next_run_at: paymentDate.toISOString(),
  }
}
