import type { Account } from "@/types/account/account-types"

export const SavingGoalStatus = {
  ACTIVE: "active",
  COMPLETED: "completed",
} as const

export type SavingGoalStatus =
  (typeof SavingGoalStatus)[keyof typeof SavingGoalStatus]

/** `reserve` sets money aside for a goal; `release` gives it back. */
export const AllocationType = {
  RESERVE: "reserve",
  RELEASE: "release",
} as const

export type AllocationType =
  (typeof AllocationType)[keyof typeof AllocationType]

export type SavingGoalAllocation = {
  id: string
  savingGoalId: string
  amount: number
  type: AllocationType
  note: string | null
  createdAt: string
}

export type SavingGoalAllocation_Response = {
  id: string
  user_id: string
  saving_goal_id: string
  amount: number
  type: AllocationType
  note: string | null
  created_at: string
}

export type SavingGoalImage = {
  id: string
  /** The object's path in the `saving-goal-images` bucket. */
  path: string
  /** A signed link valid for an hour, or `null` if it couldn't be created. */
  url: string | null
  position: number
}

export type SavingGoalImage_Response = {
  id: string
  user_id: string
  saving_goal_id: string
  storage_path: string
  position: number
  created_at: string
}

export type SavingGoal = {
  id: string
  userId: string
  accountId: string
  title: string
  description: string | null
  targetAmount: number
  /** Reserved minus released. Computed from the allocations, never stored. */
  savedAmount: number
  /** `yyyy-MM-dd`, or `null` when the goal has no deadline. */
  targetDate: string | null
  status: SavingGoalStatus
  completedAt: string | null
  /** `null` only if the account could not be loaded. */
  account: Account | null
  /** Newest first. */
  allocations: Array<SavingGoalAllocation>
  /** In display order; the first is the cover. */
  images: Array<SavingGoalImage>
  /**
   * The account's balance is below what its active goals have reserved, so
   * this goal's money may already have been spent. Always `false` once
   * completed.
   */
  isUnderfunded: boolean
  createdAt: string
  updatedAt: string
}

export type SavingGoal_Response = {
  id: string
  user_id: string
  account_id: string
  title: string
  description: string | null
  target_amount: number
  target_date: string | null
  status: SavingGoalStatus
  completed_at: string | null
  created_at: string
  updated_at: string
}
