"use server"

import { toMutationResult, type MutationResult } from "@/lib/supabase/result"
import { getUserDb } from "@/lib/supabase/user-db"

const PATH = "/accounts"

export async function createAccount(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await db.insert("accounts", {
      name: formData.get("name") as string,
      current_balance: Number(formData.get("currentBalance")),
      currency: formData.get("currency") as string,
      is_archived: false,
    }),
    PATH
  )
}

export async function updateAccount(
  formData: FormData
): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(
    await db.update("accounts", formData.get("id") as string, {
      name: formData.get("name") as string,
      currency: formData.get("currency") as string,
      is_archived: formData.get("isArchived") === "true",
    }),
    PATH
  )
}

export async function deleteAccount(id: string): Promise<MutationResult> {
  const db = await getUserDb()

  return toMutationResult(await db.remove("accounts", id), PATH)
}
