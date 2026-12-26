import { getTranslations } from "next-intl/server"

import type { SavingGoalImage_Response } from "@/types/saving-goal/saving-goal-types"

import type { WriteOutcome } from "../result"
import { SAVING_GOAL_IMAGES } from "../storage/buckets"
import { findUnusablePaths, removeObjects } from "../storage/server"
import type { UserDb } from "../user-db"

/**
 * Makes `paths` the goal's images, in display order. Paths the goal doesn't
 * have yet must already be uploaded to the user's folder; nothing changes if
 * one isn't. Images left out are deleted, files included.
 *
 * The rows are written one by one, without a database transaction. Deleted
 * images' files are removed last and best effort: a failure there leaves an
 * unused file in storage, not a broken image.
 */
export async function setGoalImages(
  db: UserDb,
  goalId: string,
  paths: ReadonlyArray<string>
): Promise<WriteOutcome> {
  const current = await db
    .select("saving_goal_images", "id, storage_path, position")
    .eq("saving_goal_id", goalId)
    .overrideTypes<
      Array<Pick<SavingGoalImage_Response, "id" | "storage_path" | "position">>,
      { merge: false }
    >()
  if (current.error) {
    return { error: current.error }
  }

  const existing = new Map(current.data.map((row) => [row.storage_path, row]))
  const added = paths.filter((path) => !existing.has(path))
  const unusable = await findUnusablePaths(db, SAVING_GOAL_IMAGES, added)
  if (unusable.error) {
    return { error: { message: unusable.error } }
  }
  if ((unusable.data ?? []).length > 0) {
    const t = await getTranslations("savings.validation")
    return { error: { message: t("imageNotFound") } }
  }

  const removed = current.data.filter(
    (row) => !paths.includes(row.storage_path)
  )
  for (const row of removed) {
    const { error } = await db.remove("saving_goal_images", row.id)
    if (error) return { error }
  }

  for (const [position, path] of paths.entries()) {
    const row = existing.get(path)
    if (row && row.position !== position) {
      const { error } = await db.update("saving_goal_images", row.id, {
        position,
      })
      if (error) return { error }
    }
  }

  if (added.length > 0) {
    const { error } = await db.insert(
      "saving_goal_images",
      added.map((path) => ({
        saving_goal_id: goalId,
        storage_path: path,
        position: paths.indexOf(path),
      }))
    )
    if (error) return { error }
  }

  await removeObjects(
    db,
    SAVING_GOAL_IMAGES,
    removed.map((row) => row.storage_path)
  )
  return { error: null }
}

/**
 * Deletes rows whose deletion cascades to goal images, then the images'
 * files. `goalIds` are the goals the delete takes with it; their paths are
 * read first, because the rows are gone afterwards. File removal is best
 * effort, as in `setGoalImages`.
 */
export async function deleteWithGoalImages(
  db: UserDb,
  goalIds: ReadonlyArray<string>,
  deleteRows: () => PromiseLike<WriteOutcome>
): Promise<WriteOutcome> {
  let paths: Array<string> = []
  if (goalIds.length > 0) {
    const images = await db
      .select("saving_goal_images", "storage_path")
      .in("saving_goal_id", [...goalIds])
      .overrideTypes<
        Array<Pick<SavingGoalImage_Response, "storage_path">>,
        { merge: false }
      >()
    if (images.error) {
      return { error: images.error }
    }
    paths = images.data.map((image) => image.storage_path)
  }

  const deleted = await deleteRows()
  if (!deleted.error) {
    await removeObjects(db, SAVING_GOAL_IMAGES, paths)
  }
  return deleted
}
