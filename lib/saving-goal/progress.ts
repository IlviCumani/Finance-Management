import { differenceInCalendarMonths, parseISO, startOfDay } from "date-fns"

import {
  AllocationType,
  SavingGoalStatus,
} from "@/types/saving-goal/saving-goal-types"

type LedgerEntry = { amount: number; type: AllocationType }

/** Money currently set aside for a goal: everything reserved minus released. */
export function savedAmount(allocations: Array<LedgerEntry>): number {
  return allocations.reduce(
    (sum, { amount, type }) =>
      type === AllocationType.RESERVE ? sum + amount : sum - amount,
    0
  )
}

/**
 * How much each account holds for its active goals. A completed goal's money
 * was spent on the purchase, so it no longer counts.
 */
export function reservedByAccount(
  goals: Array<{
    accountId: string
    status: SavingGoalStatus
    savedAmount: number
  }>
): Map<string, number> {
  const reserved = new Map<string, number>()
  for (const goal of goals) {
    if (goal.status !== SavingGoalStatus.ACTIVE) continue
    reserved.set(
      goal.accountId,
      (reserved.get(goal.accountId) ?? 0) + goal.savedAmount
    )
  }
  return reserved
}

/** The part of a balance not set aside for any goal. Can be negative. */
export function availableBalance(balance: number, reserved: number): number {
  return balance - reserved
}

/** The largest amount that can still be reserved for a goal. */
export function maxReservable(available: number, remaining: number): number {
  return Math.max(0, Math.min(available, remaining))
}

/** Progress towards the target, from 0 to 100. */
export function progressPercent(saved: number, target: number): number {
  if (target <= 0) return 0
  return Math.min(100, Math.max(0, (saved / target) * 100))
}

export type Pace =
  /** Nothing is missing. */
  | { kind: "funded" }
  /** Money is missing and the goal has no target date. */
  | { kind: "noDeadline" }
  /** Money is missing and the target date has passed. */
  | { kind: "overdue" }
  | { kind: "onTrack"; perMonth: number; monthsLeft: number }

/**
 * What the user has to save each month to reach the target by `targetDate`
 * (`yyyy-MM-dd`). Months are counted as calendar months from `today`, at
 * least one, and the monthly amount is rounded up so it reaches the target.
 */
export function monthlyPace(
  remaining: number,
  targetDate: string | null,
  today: Date
): Pace {
  if (remaining <= 0) return { kind: "funded" }
  if (!targetDate) return { kind: "noDeadline" }

  const deadline = parseISO(targetDate)
  if (deadline < startOfDay(today)) return { kind: "overdue" }

  const monthsLeft = Math.max(1, differenceInCalendarMonths(deadline, today))
  return {
    kind: "onTrack",
    perMonth: Math.ceil(remaining / monthsLeft),
    monthsLeft,
  }
}
