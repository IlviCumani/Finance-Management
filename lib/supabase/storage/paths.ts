import type { StorageBucket } from "./buckets"

/*
 * Object paths, shared by the browser (which uploads) and the server (which
 * decides what may be stored in a table). A path is `<user id>/<uuid>.<ext>`;
 * the table row, not the path, says what the file belongs to.
 */

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"

/** A fresh path in the owner's folder for a file of this type. */
export function newObjectPath(ownerId: string, file: { type: string }): string {
  const extension = EXTENSIONS[file.type] ?? "bin"
  return `${ownerId}/${crypto.randomUUID()}.${extension}`
}

/**
 * Whether `path` is one `newObjectPath` could have made for `ownerId`. Used
 * before storing a path the browser sent, so a row can't point at someone
 * else's file or at a crafted path.
 */
export function isOwnedObjectPath(ownerId: string, path: string): boolean {
  const folder = ownerId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const extensions = Object.values(EXTENSIONS).join("|")
  return new RegExp(`^${folder}/${UUID}\\.(${extensions})$`).test(path)
}

export type FileRejection = "tooLarge" | "unsupportedType"

/** Why the bucket would refuse this file, or `null` if it accepts it. */
export function checkFile(
  bucket: StorageBucket,
  file: { size: number; type: string }
): FileRejection | null {
  if (!bucket.mimeTypes.includes(file.type)) return "unsupportedType"
  if (file.size > bucket.maxFileSize) return "tooLarge"
  return null
}
