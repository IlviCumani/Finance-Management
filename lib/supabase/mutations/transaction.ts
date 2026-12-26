import { getTranslations } from "next-intl/server"

import {
  balanceChanges,
  reverseBalanceChanges,
  type BalanceChange,
} from "@/lib/transaction/balance"
import type { TransactionCategoryType } from "@/types/transaction-category/transaction-category-types"
import type { Transaction_Response } from "@/types/transaction/transaction-types"

import type { WriteOutcome } from "../result"
import type { UserDb } from "../user-db"

export type NewTransaction = {
  name: string
  description: string
  amount: number
  accountId: string
  toAccountId: string | null
  transactionCategoryId: string
  transactionDate: string
  transactionType: TransactionCategoryType
}

/*
 * Balances are updated before the transaction row is written or deleted, with
 * no database transaction around them. A failure in between leaves the balance
 * changed without the row. See "Balance Consistency" in docs/transactions.md.
 */

/** Records a transaction and applies it to the account balances. */
export async function insertTransaction(
  db: UserDb,
  transaction: NewTransaction
): Promise<WriteOutcome> {
  const isTransfer = transaction.transactionType === "transfer"
  const toAccountId = isTransfer ? transaction.toAccountId : null

  const balance = await applyBalanceChanges(
    db,
    balanceChanges({ ...transaction, toAccountId })
  )
  if (balance.error) {
    return balance
  }

  return db.insert("transactions", {
    name: transaction.name,
    description: transaction.description,
    amount: transaction.amount,
    account_id: transaction.accountId,
    transferred_to_account_id: toAccountId,
    transaction_category_id: transaction.transactionCategoryId,
    transaction_date: transaction.transactionDate,
    transaction_type: transaction.transactionType,
  })
}

/**
 * Deletes a transaction and undoes its effect on the account balances. The
 * amount, type and accounts are read from the database, not from the caller.
 */
export async function deleteTransactionById(
  db: UserDb,
  id: string
): Promise<WriteOutcome> {
  const { data: row, error } = await db
    .select("transactions")
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<Transaction_Response | null, { merge: false }>()

  if (error) {
    return { error }
  }
  if (!row) {
    return failure("transactionNotFound")
  }

  const balance = await applyBalanceChanges(
    db,
    reverseBalanceChanges(
      balanceChanges({
        transactionType: row.transaction_type,
        amount: row.amount,
        accountId: row.account_id,
        toAccountId: row.transferred_to_account_id,
      })
    )
  )
  if (balance.error) {
    return balance
  }

  return db.remove("transactions", id)
}

async function applyBalanceChanges(
  db: UserDb,
  changes: Array<BalanceChange>
): Promise<WriteOutcome> {
  const { data, error } = await db
    .select("accounts", "id, current_balance")
    .in(
      "id",
      changes.map((change) => change.accountId)
    )
    .overrideTypes<
      Array<{ id: string; current_balance: number }>,
      { merge: false }
    >()

  if (error) {
    return { error }
  }

  for (const { accountId, delta } of changes) {
    const account = data.find((a) => a.id === accountId)
    if (!account) {
      return failure("accountNotFound")
    }

    const { error: updateError } = await db.update("accounts", accountId, {
      current_balance: account.current_balance + delta,
    })
    if (updateError) {
      return { error: updateError }
    }
  }

  return { error: null }
}

async function failure(
  key: "accountNotFound" | "transactionNotFound"
): Promise<WriteOutcome> {
  const t = await getTranslations("transactions.actions")
  return { error: { message: t(key) } }
}
