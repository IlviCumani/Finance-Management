import type {
  Transaction,
  Transaction_Response,
} from "@/types/transaction/transaction-types"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"
import { getAccountsByIds } from "./account"
import { getTransactionCategoriesByIds } from "./transaction-category"

/**
 * PostgREST returns at most this many rows per request (the project's
 * "Max rows" setting, 1000 by default) and silently drops the rest, so longer
 * lists are read in pages of this size. Must not exceed that setting.
 */
export const TRANSACTIONS_PAGE_SIZE = 1000

/**
 * The user's transactions, newest first, with their accounts and category
 * joined. `from` and `to` bound `transaction_date`, both inclusive. Reads every
 * matching row, however many pages that takes.
 */
export async function listTransactions({
  from,
  to,
}: { from?: Date; to?: Date } = {}): Promise<QueryResult<Array<Transaction>>> {
  const db = await getUserDb()
  const rows: Array<Transaction_Response> = []

  for (let offset = 0; ; offset += TRANSACTIONS_PAGE_SIZE) {
    let query = db.select("transactions")
    if (from) {
      query = query.gte("transaction_date", from.toISOString())
    }
    if (to) {
      query = query.lte("transaction_date", to.toISOString())
    }

    // `id` breaks ties so a row can't move between pages.
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + TRANSACTIONS_PAGE_SIZE - 1)
      .overrideTypes<Array<Transaction_Response>, { merge: false }>()

    if (error) {
      return { error: error.message }
    }

    rows.push(...data)
    if (data.length < TRANSACTIONS_PAGE_SIZE) break
  }

  return hydrateTransactions(rows)
}

async function hydrateTransactions(
  rows: Array<Transaction_Response>
): Promise<QueryResult<Array<Transaction>>> {
  const accountIds = new Set<string>()
  const categoryIds = new Set<string>()
  for (const row of rows) {
    accountIds.add(row.account_id)
    if (row.transferred_to_account_id) {
      accountIds.add(row.transferred_to_account_id)
    }
    categoryIds.add(row.transaction_category_id)
  }

  const [accounts, categories] = await Promise.all([
    getAccountsByIds([...accountIds]),
    getTransactionCategoriesByIds([...categoryIds]),
  ])

  if (accounts.error) {
    return { error: accounts.error }
  }
  if (categories.error) {
    return { error: categories.error }
  }

  const accountById = new Map((accounts.data ?? []).map((a) => [a.id, a]))
  const categoryById = new Map((categories.data ?? []).map((c) => [c.id, c]))

  return {
    data: rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      account: accountById.get(row.account_id) ?? null,
      transferredToAccount: row.transferred_to_account_id
        ? (accountById.get(row.transferred_to_account_id) ?? null)
        : null,
      transactionCategory:
        categoryById.get(row.transaction_category_id) ?? null,
      name: row.name,
      description: row.description,
      amount: row.amount,
      transactionDate: row.transaction_date,
      transactionType: row.transaction_type,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
  }
}
