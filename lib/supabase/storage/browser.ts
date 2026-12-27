import { createClient } from "../client"
import type { QueryResult } from "../result"
import type { StorageBucket } from "./buckets"
import { newObjectPath } from "./paths"

/*
 * Uploads go straight from the browser to Supabase Storage, so large files
 * never pass through a Server Action (Vercel limits request bodies to 4.5 MB).
 * The storage policies keep each user inside their own folder; the Server
 * Action that stores the paths checks them again.
 */

/**
 * Uploads `files` into the owner's folder and returns their paths, in the
 * same order. All or nothing: if one upload fails, the ones that succeeded
 * are removed and the error is returned.
 */
export async function uploadToStorage(
  bucket: StorageBucket,
  ownerId: string,
  files: ReadonlyArray<File>
): Promise<QueryResult<Array<string>>> {
  if (files.length === 0) {
    return { data: [] }
  }

  const storage = createClient().storage.from(bucket.id)
  const results = await Promise.all(
    files.map((file) =>
      storage.upload(newObjectPath(ownerId, file), file, {
        contentType: file.type,
        upsert: false,
      })
    )
  )

  const failed = results.find((result) => result.error)
  if (failed?.error) {
    await removeFromStorage(
      bucket,
      results.flatMap((result) => (result.data ? [result.data.path] : []))
    )
    return { error: failed.error.message }
  }

  return { data: results.map((result) => result.data!.path) }
}

/**
 * Removes uploaded files, for example when the form they were uploaded for
 * fails to save. Best effort: a failure leaves the files in storage, unused.
 */
export async function removeFromStorage(
  bucket: StorageBucket,
  paths: ReadonlyArray<string>
): Promise<void> {
  if (paths.length === 0) return
  await createClient()
    .storage.from(bucket.id)
    .remove([...paths])
}
