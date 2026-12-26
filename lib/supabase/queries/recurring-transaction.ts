import type { Account } from "@/types/account/account-types"
import type {
  RecurringTransaction,
  RecurringTransaction_Response,
} from "@/types/recurring-transactions/recurring-transactions-type"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"
import { getAccountsByIds } from "./account"

export function toRecurringTransaction(
  row: RecurringTransaction_Response,
  account: Account | null
): RecurringTransaction {
  return {
    id: row.id,
    userId: row.user_id,
    account,
    name: row.name,
    description: row.description ?? undefined,
    amount: row.amount,
    frequency: row.frequency,
    nextRunAt: row.next_run_at,
    lastRunAt: row.last_run_at,
    isActive: row.is_active,
    autoExecute: row.auto_execute,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** The user's recurring transactions, newest first, with their account joined. */
export async function listRecurringTransactions(): Promise<
  QueryResult<Array<RecurringTransaction>>
> {
  const db = await getUserDb()
  const { data, error } = await db
    .select("recurring_transactions")
    .order("created_at", { ascending: false })
    .overrideTypes<Array<RecurringTransaction_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  const accounts = await getAccountsByIds([
    ...new Set(data.map((row) => row.account_id)),
  ])

  if (accounts.error) {
    return { error: accounts.error }
  }

  const accountById = new Map((accounts.data ?? []).map((a) => [a.id, a]))

  return {
    data: data.map((row) =>
      toRecurringTransaction(row, accountById.get(row.account_id) ?? null)
    ),
  }
}
