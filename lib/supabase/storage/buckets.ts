/**
 * The app's Supabase Storage buckets. Each bucket's size and type limits are
 * also set on the bucket itself, which is what enforces them; these copies let
 * the browser explain a rejection before uploading. Keep them in step with
 * the bucket settings described in docs/storage.md.
 *
 * Every object lives under `<user id>/`, and the storage policies only let a
 * user read, upload and delete objects in their own folder.
 */
export type StorageBucket = {
  id: string
  /** Bytes. */
  maxFileSize: number
  mimeTypes: ReadonlyArray<string>
}

export const SAVING_GOAL_IMAGES = {
  id: "saving-goal-images",
  maxFileSize: 5 * 1024 * 1024,
  mimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const satisfies StorageBucket

/** How long a signed link to a private object stays valid, in seconds. */
export const SIGNED_URL_TTL_SECONDS = 60 * 60
