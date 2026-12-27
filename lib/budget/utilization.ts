export type BudgetStatus = "ok" | "near" | "full" | "over"

export type BudgetUtilization = {
  /** Spend as a percentage of the limit, not capped. `0` when there is no limit. */
  percent: number
  /** Limit minus spend. Negative when over the limit. */
  remaining: number
  status: BudgetStatus
}

/** Warning starts at this share of the limit. */
const NEAR_LIMIT_PERCENT = 80

/**
 * How much of a budget limit has been spent. The budgets page and the
 * dashboard both use it, so their progress colours and badges agree.
 */
export function budgetUtilization(
  spent: number,
  limit: number
): BudgetUtilization {
  const percent = limit > 0 ? (spent / limit) * 100 : 0
  const remaining = limit - spent

  let status: BudgetStatus = "ok"
  if (percent > 100) status = "over"
  else if (percent === 100) status = "full"
  else if (percent >= NEAR_LIMIT_PERCENT) status = "near"

  return { percent, remaining, status }
}

/** Progress bar classes for each status, shared by every budget bar. */
export const BUDGET_PROGRESS_CLASS: Record<BudgetStatus, string> = {
  ok: "",
  near: "[&>div]:bg-amber-500",
  full: "[&>div]:bg-muted-foreground",
  over: "[&>div]:bg-red-500",
}
