import type { Transaction } from "@/types/transaction/transaction-types"

export function isIncome(t: Transaction): boolean {
  return t.transactionType === "income"
}

/** Spending on the dashboard: `expense` and `subscription` transactions. */
export function isExpense(t: Transaction): boolean {
  return t.transactionType === "expense" || t.transactionType === "subscription"
}

/**
 * Change from `previous` to `current` in percent, or `undefined` when there is
 * nothing to compare with. A negative `previous` (an overdrawn balance) still
 * gives a positive change when the value went up.
 */
export function getPercentageDifference(
  current: number,
  previous: number
): number | undefined {
  if (previous === 0) return undefined

  const difference = ((current - previous) / Math.abs(previous)) * 100
  return Number.isFinite(difference) ? difference : undefined
}
