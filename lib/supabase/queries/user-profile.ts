import type { Profile_Response } from "@/types/profile/profile-types"

import type { QueryResult } from "../result"
import { getUserDb } from "../user-db"

/**
 * The signed-in user's `profiles` row (snake_case, unmapped) and auth user.
 * Redirects to the login page without a session; throws if the row is missing.
 */
export async function getLoggedUserProfile() {
  const db = await getUserDb()
  const { data, error } = await db
    .selectProfile()
    .overrideTypes<Profile_Response, { merge: false }>()

  if (error) {
    throw error
  }

  return {
    loggedUserDetails: data,
    user: db.user,
  }
}

/** The signed-in user's monthly total budget (`profiles.total_budget`). */
export async function getTotalBudget(): Promise<QueryResult<number>> {
  const db = await getUserDb()
  const { data, error } = await db
    .selectProfile("total_budget")
    .overrideTypes<Pick<Profile_Response, "total_budget">, { merge: false }>()

  if (error) {
    return { error: error.message }
  }
  return { data: data.total_budget ?? 0 }
}
