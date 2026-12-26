import type { Account, Account_Response } from "@/types/account/account-types"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"

export function toAccount(row: Account_Response): Account {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    currentBalance: row.current_balance,
    currency: row.currency,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * The user's accounts, newest first. The accounts page and the dashboard
 * include archived ones; account pickers leave them out.
 */
export async function listAccounts({
  includeArchived,
}: {
  includeArchived: boolean
}): Promise<QueryResult<Array<Account>>> {
  const db = await getUserDb()

  let query = db.select("accounts")
  if (!includeArchived) {
    query = query.eq("is_archived", false)
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .overrideTypes<Array<Account_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  return { data: data.map(toAccount) }
}

/** Accounts by id, archived ones included, for joining onto other rows. */
export async function getAccountsByIds(
  ids: Array<string>
): Promise<QueryResult<Array<Account>>> {
  if (ids.length === 0) {
    return { data: [] }
  }

  const db = await getUserDb()
  const { data, error } = await db
    .select("accounts")
    .in("id", ids)
    .overrideTypes<Array<Account_Response>, { merge: false }>()

  if (error) {
    return { error: error.message }
  }

  return { data: data.map(toAccount) }
}
