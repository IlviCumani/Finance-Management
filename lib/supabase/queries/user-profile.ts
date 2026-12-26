import type { Profile_Response } from "@/types/profile/profile-types"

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
