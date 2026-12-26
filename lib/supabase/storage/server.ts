import type { QueryResult, WriteOutcome } from "../result"
import type { UserDb } from "../user-db"
import { SIGNED_URL_TTL_SECONDS, type StorageBucket } from "./buckets"
import { isOwnedObjectPath } from "./paths"

/*
 * Server-side access to private buckets, as the signed-in user: the storage
 * policies apply, so these can only reach the user's own folder. Tables store
 * object paths; links are created here when a page needs them.
 */

/**
 * Signed links for `paths`, valid for `SIGNED_URL_TTL_SECONDS`. A path whose
 * object is missing or not readable has no entry in the map.
 */
export async function createSignedUrls(
  db: UserDb,
  bucket: StorageBucket,
  paths: ReadonlyArray<string>
): Promise<QueryResult<Map<string, string>>> {
  if (paths.length === 0) {
    return { data: new Map() }
  }

  const { data, error } = await db.supabase.storage
    .from(bucket.id)
    .createSignedUrls([...paths], SIGNED_URL_TTL_SECONDS)

  if (error) {
    return { error: error.message }
  }

  const urls = new Map<string, string>()
  for (const entry of data) {
    if (!entry.error && entry.path && entry.signedUrl) {
      urls.set(entry.path, entry.signedUrl)
    }
  }
  return { data: urls }
}

/**
 * The paths that must not be stored for this user: not shaped like a path in
 * their folder, or with no uploaded object behind them.
 */
export async function findUnusablePaths(
  db: UserDb,
  bucket: StorageBucket,
  paths: ReadonlyArray<string>
): Promise<QueryResult<Array<string>>> {
  const foreign = paths.filter((path) => !isOwnedObjectPath(db.userId, path))
  const owned = paths.filter((path) => isOwnedObjectPath(db.userId, path))

  const urls = await createSignedUrls(db, bucket, owned)
  if (urls.error) {
    return { error: urls.error }
  }

  return {
    data: [...foreign, ...owned.filter((path) => !urls.data?.has(path))],
  }
}

/** Deletes objects from the user's folder. */
export async function removeObjects(
  db: UserDb,
  bucket: StorageBucket,
  paths: ReadonlyArray<string>
): Promise<WriteOutcome> {
  if (paths.length === 0) {
    return { error: null }
  }

  const { error } = await db.supabase.storage.from(bucket.id).remove([...paths])
  return { error: error ? { message: error.message } : null }
}
