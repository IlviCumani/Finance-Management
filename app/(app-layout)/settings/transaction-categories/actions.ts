"use server"

import { toMutationResult, type MutationResult } from "@/lib/supabase/result"
import { getUserDb } from "@/lib/supabase/user-db"
import type { TransactionCategoryType } from "@/types/transaction-category/transaction-category-types"

const PATH = "/settings/transaction-categories"

export async function createTransactionCategory(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await db.insert("transaction_categories", {
      name: formData.get("name") as string,
      type: formData.get("type") as TransactionCategoryType,
    }),
    PATH
  )
}

export async function updateTransactionCategory(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await db.update("transaction_categories", formData.get("id") as string, {
      name: formData.get("name") as string,
      type: formData.get("type") as TransactionCategoryType,
    }),
    PATH
  )
}

export async function deleteTransactionCategory(
  id: string
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(await db.remove("transaction_categories", id), PATH)
}
