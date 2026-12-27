import { reservedByAccount, savedAmount } from "@/lib/saving-goal/progress"
import type { Account } from "@/types/account/account-types"
import {
  SavingGoalStatus,
  type SavingGoal,
  type SavingGoal_Response,
  type SavingGoalAllocation,
  type SavingGoalAllocation_Response,
  type SavingGoalImage,
  type SavingGoalImage_Response,
} from "@/types/saving-goal/saving-goal-types"

import type { QueryResult } from "../result"
import { SAVING_GOAL_IMAGES } from "../storage/buckets"
import { createSignedUrls } from "../storage/server"
import { getUserDb, type UserDb } from "../user-db"
import { getAccountsByIds } from "./account"

export function toSavingGoalAllocation(
  row: SavingGoalAllocation_Response
): SavingGoalAllocation {
  return {
    id: row.id,
    savingGoalId: row.saving_goal_id,
    amount: row.amount,
    type: row.type,
    note: row.note,
    createdAt: row.created_at,
  }
}

export function toSavingGoalImage(
  row: SavingGoalImage_Response,
  url: string | null
): SavingGoalImage {
  return {
    id: row.id,
    path: row.storage_path,
    url,
    position: row.position,
  }
}

/**
 * Maps a goal row. `allocations` and `images` must be the goal's own, newest
 * first and in display order; `isUnderfunded` is filled in by
 * `listSavingGoals`, which sees every goal.
 */
export function toSavingGoal(
  row: SavingGoal_Response,
  allocations: Array<SavingGoalAllocation>,
  images: Array<SavingGoalImage>,
  account: Account | null
): SavingGoal {
  return {
    id: row.id,
    userId: row.user_id,
    accountId: row.account_id,
    title: row.title,
    description: row.description,
    targetAmount: row.target_amount,
    savedAmount: savedAmount(allocations),
    targetDate: row.target_date,
    status: row.status,
    completedAt: row.completed_at,
    account,
    allocations,
    images,
    isUnderfunded: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * The user's saving goals, newest first, each with its account, its
 * allocations, the amount saved and its images with signed links. An active
 * goal is underfunded when its account's balance is below what all active
 * goals on it have reserved. If links can't be created, images keep a `null`
 * `url` rather than failing the whole list.
 */
export async function listSavingGoals(): Promise<
  QueryResult<Array<SavingGoal>>
> {
  const db = await getUserDb()
  const [goals, allocations, images] = await Promise.all([
    db
      .select("saving_goals")
      .order("created_at", { ascending: false })
      .overrideTypes<Array<SavingGoal_Response>, { merge: false }>(),
    db
      .select("saving_goal_allocations")
      .order("created_at", { ascending: false })
      .overrideTypes<Array<SavingGoalAllocation_Response>, { merge: false }>(),
    db
      .select("saving_goal_images")
      .order("position", { ascending: true })
      .overrideTypes<Array<SavingGoalImage_Response>, { merge: false }>(),
  ])

  if (goals.error) {
    return { error: goals.error.message }
  }
  if (allocations.error) {
    return { error: allocations.error.message }
  }
  if (images.error) {
    return { error: images.error.message }
  }

  const [accounts, urls] = await Promise.all([
    getAccountsByIds([...new Set(goals.data.map((goal) => goal.account_id))]),
    createSignedUrls(
      db,
      SAVING_GOAL_IMAGES,
      images.data.map((image) => image.storage_path)
    ),
  ])
  if (accounts.error) {
    return { error: accounts.error }
  }

  const imagesByGoal = Map.groupBy(
    images.data.map((image) => ({
      goalId: image.saving_goal_id,
      image: toSavingGoalImage(
        image,
        urls.data?.get(image.storage_path) ?? null
      ),
    })),
    ({ goalId }) => goalId
  )

  const allocationsByGoal = Map.groupBy(
    allocations.data.map(toSavingGoalAllocation),
    (allocation) => allocation.savingGoalId
  )
  const mapped = goals.data.map((row) =>
    toSavingGoal(
      row,
      allocationsByGoal.get(row.id) ?? [],
      (imagesByGoal.get(row.id) ?? []).map(({ image }) => image),
      accounts.data?.find((account) => account.id === row.account_id) ?? null
    )
  )

  const reserved = reservedByAccount(mapped)
  return {
    data: mapped.map((goal) => ({
      ...goal,
      isUnderfunded:
        goal.status === SavingGoalStatus.ACTIVE &&
        goal.account !== null &&
        goal.account.currentBalance < (reserved.get(goal.accountId) ?? 0),
    })),
  }
}

/** One of the user's goals as stored, or `null` if there is no such goal. */
export async function getSavingGoalRow(
  db: UserDb,
  id: string
): Promise<QueryResult<SavingGoal_Response | null>> {
  const { data, error } = await db
    .select("saving_goals")
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<SavingGoal_Response | null, { merge: false }>()

  if (error) {
    return { error: error.message }
  }
  return { data }
}

export type AccountFunds = {
  balance: number
  currency: string
  /** Total saved by the account's active goals. */
  reserved: number
  /** What each active goal on the account has saved. */
  savedByGoal: Map<string, number>
}

/**
 * The money an account holds and how much of it its active goals have set
 * aside, for checking a reservation before it is written. `null` when the
 * account doesn't exist or belongs to someone else.
 */
export async function getAccountFunds(
  db: UserDb,
  accountId: string
): Promise<QueryResult<AccountFunds | null>> {
  const [account, goals] = await Promise.all([
    db
      .select("accounts", "id, current_balance, currency")
      .eq("id", accountId)
      .maybeSingle()
      .overrideTypes<
        { id: string; current_balance: number; currency: string } | null,
        { merge: false }
      >(),
    db
      .select("saving_goals", "id")
      .eq("account_id", accountId)
      .eq("status", SavingGoalStatus.ACTIVE)
      .overrideTypes<Array<{ id: string }>, { merge: false }>(),
  ])

  if (account.error) {
    return { error: account.error.message }
  }
  if (goals.error) {
    return { error: goals.error.message }
  }
  if (!account.data) {
    return { data: null }
  }

  const goalIds = goals.data.map((goal) => goal.id)
  const savedByGoal = new Map<string, number>(goalIds.map((id) => [id, 0]))

  if (goalIds.length > 0) {
    const allocations = await db
      .select("saving_goal_allocations", "saving_goal_id, amount, type")
      .in("saving_goal_id", goalIds)
      .overrideTypes<
        Array<
          Pick<
            SavingGoalAllocation_Response,
            "saving_goal_id" | "amount" | "type"
          >
        >,
        { merge: false }
      >()

    if (allocations.error) {
      return { error: allocations.error.message }
    }

    for (const [goalId, entries] of Map.groupBy(
      allocations.data,
      (allocation) => allocation.saving_goal_id
    )) {
      savedByGoal.set(goalId, savedAmount(entries))
    }
  }

  return {
    data: {
      balance: account.data.current_balance,
      currency: account.data.currency,
      reserved: [...savedByGoal.values()].reduce((sum, v) => sum + v, 0),
      savedByGoal,
    },
  }
}
