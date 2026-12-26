import { revalidatePath } from "next/cache"

/** What every query returns: the mapped data, or the reason it failed. */
export type QueryResult<T> =
  { data: T; error?: undefined } | { data?: undefined; error: string }

/** What every mutating Server Action returns. */
export type MutationResult =
  { success: true; error?: undefined } | { success?: undefined; error: string }

/** A Supabase write response, or a domain mutation shaped like one. */
export type WriteOutcome = { error: { message: string } | null }

/** Turns a write into an action result, revalidating `path` only on success. */
export function toMutationResult(
  { error }: WriteOutcome,
  path: string
): MutationResult {
  if (error) {
    return { error: error.message }
  }

  revalidatePath(path)
  return { success: true }
}
