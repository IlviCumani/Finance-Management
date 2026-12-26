"use server"

import {
  deleteTransactionById,
  insertTransaction,
} from "@/lib/supabase/mutations/transaction"
import { toMutationResult, type MutationResult } from "@/lib/supabase/result"
import { getUserDb } from "@/lib/supabase/user-db"
import type { TransactionCategoryType } from "@/types/transaction-category/transaction-category-types"

const PATH = "/transactions"

export async function createTransaction(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await insertTransaction(db, {
      name: formData.get("name") as string,
      description: formData.get("description") as string,
      amount: Number(formData.get("amount")),
      accountId: formData.get("accountId") as string,
      toAccountId: (formData.get("toAccountId") as string | null) || null,
      transactionCategoryId: formData.get("transactionCategoryId") as string,
      transactionDate: formData.get("transactionDate") as string,
      transactionType: formData.get(
        "transactionType"
      ) as TransactionCategoryType,
    }),
    PATH
  )
}

export async function deleteTransaction(id: string): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(await deleteTransactionById(db, id), PATH)
}
