import { cache } from "react"

import { requireUser } from "@/lib/require-user"
import { createActionClient } from "./actions"

/** Tables whose rows belong to one user through a `user_id` column. */
export type UserTable =
  | "accounts"
  | "transactions"
  | "transaction_categories"
  | "recurring_transactions"
  | "budget_categories"
  | "saving_goals"
  | "saving_goal_allocations"
  | "saving_goal_images"

type Values = Record<string, unknown>

/**
 * The signed-in user's view of the database. Every read, update and delete is
 * filtered by `user_id` and every inserted row gets it, on top of RLS, so callers
 * cannot forget the owner check. Redirects to the login page without a session.
 *
 * Memoized for one render pass, so a page that runs several queries
 * authenticates once. In Server Actions `cache` does nothing; pass the returned
 * object to helpers instead of calling this again.
 */
export const getUserDb = cache(async () => {
  const [supabase, user] = await Promise.all([
    createActionClient(),
    requireUser(),
  ])
  const userId = user.id

  return {
    supabase,
    user,
    userId,
    select: (table: UserTable, columns = "*") =>
      supabase.from(table).select(columns).eq("user_id", userId),
    insert: (table: UserTable, values: Values | Array<Values>) =>
      supabase
        .from(table)
        .insert(
          Array.isArray(values)
            ? values.map((row) => ({ ...row, user_id: userId }))
            : { ...values, user_id: userId }
        ),
    update: (table: UserTable, id: string, values: Values) =>
      supabase.from(table).update(values).eq("id", id).eq("user_id", userId),
    remove: (table: UserTable, id: string) =>
      supabase.from(table).delete().eq("id", id).eq("user_id", userId),
    /** The user's `profiles` row, which is keyed by `id` instead of `user_id`. */
    selectProfile: (columns = "*") =>
      supabase.from("profiles").select(columns).eq("id", userId).single(),
    updateProfile: (values: Values) =>
      supabase.from("profiles").update(values).eq("id", userId),
  }
})

export type UserDb = Awaited<ReturnType<typeof getUserDb>>
