import {
  TransactionCategoryTypeEnum,
  type TransactionCategoryType,
} from "@/types/transaction-category/transaction-category-types"

export type BalanceChange = { accountId: string; delta: number }

export type BalanceSource = {
  transactionType: TransactionCategoryType
  amount: number
  accountId: string
  /** Destination of a transfer. `null` when it was never set or was deleted. */
  toAccountId?: string | null
}

/**
 * How a transaction moves account balances when it is recorded. `amount` is
 * always positive; the type sets the direction. This is the only place that
 * decides it: creating, deleting and the dashboard's balance history all use it.
 */
export function balanceChanges(
  transaction: BalanceSource
): Array<BalanceChange> {
  const { transactionType, amount, accountId, toAccountId } = transaction

  switch (transactionType) {
    case TransactionCategoryTypeEnum.INCOME:
      return [{ accountId, delta: amount }]
    case TransactionCategoryTypeEnum.EXPENSE:
    case TransactionCategoryTypeEnum.SUBSCRIPTION:
      return [{ accountId, delta: -amount }]
    case TransactionCategoryTypeEnum.TRANSFER:
      return mergeByAccount([
        { accountId, delta: -amount },
        ...(toAccountId ? [{ accountId: toAccountId, delta: amount }] : []),
      ])
  }
}

/** The changes that undo `changes`, for deleting a transaction. */
export function reverseBalanceChanges(
  changes: Array<BalanceChange>
): Array<BalanceChange> {
  return changes.map(({ accountId, delta }) => ({ accountId, delta: -delta }))
}

function mergeByAccount(changes: Array<BalanceChange>): Array<BalanceChange> {
  const deltas = new Map<string, number>()
  for (const { accountId, delta } of changes) {
    deltas.set(accountId, (deltas.get(accountId) ?? 0) + delta)
  }
  return [...deltas].map(([accountId, delta]) => ({ accountId, delta }))
}
