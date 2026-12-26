import type {
  TransactionCategory,
  TransactionCategory_Response,
} from "@/types/transaction-category/transaction-category-types"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"

export function toTransactionCategory(
  row: TransactionCategory_Response
): TransactionCategory {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    type: row.type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isSystem: row.is_system,
  }
}

/** All of the user's transaction categories, newest first. */
export async function listTransactionCategories(): Promise<
  QueryResult<Array<TransactionCategory>>
> {
  const db = await getUserDb()
  const { data, error } = await db
    .select("transaction_categories")
    .order("created_at", { ascending: false })
    .overrideTypes<Array<TransactionCategory_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  return {
    data: data.map(toTransactionCategory),
  }
}

/** Categories by id, for joining onto transactions. */
export async function getTransactionCategoriesByIds(
  ids: Array<string>
): Promise<QueryResult<Array<TransactionCategory>>> {
  if (ids.length === 0) {
    return { data: [] }
  }

  const db = await getUserDb()
  const { data, error } = await db
    .select("transaction_categories")
    .in("id", ids)
    .overrideTypes<Array<TransactionCategory_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  return {
    data: data.map(toTransactionCategory),
  }
}
