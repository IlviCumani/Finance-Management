import { describe, expect, it } from "vitest"

import { SAVING_GOAL_IMAGES } from "@/lib/supabase/storage/buckets"
import {
  checkFile,
  isOwnedObjectPath,
  newObjectPath,
} from "@/lib/supabase/storage/paths"

const OWNER = "0b6f2c1e-6a43-4a5e-9a51-3d1f0d2b7c11"
const OTHER = "9c1d4e2f-1b2a-4c3d-8e4f-5a6b7c8d9e0f"
const FILE_ID = "11111111-2222-4333-8444-555555555555"

describe("newObjectPath", () => {
  it("puts the file in the owner's folder under a random name", () => {
    const first = newObjectPath(OWNER, { type: "image/png" })
    const second = newObjectPath(OWNER, { type: "image/png" })

    expect(first).toMatch(new RegExp(`^${OWNER}/[0-9a-f-]{36}\\.png$`))
    expect(first).not.toBe(second)
  })

  it("names JPEGs .jpg", () => {
    expect(newObjectPath(OWNER, { type: "image/jpeg" })).toMatch(/\.jpg$/)
  })

  it("makes paths isOwnedObjectPath accepts", () => {
    const path = newObjectPath(OWNER, { type: "image/webp" })
    expect(isOwnedObjectPath(OWNER, path)).toBe(true)
  })
})

describe("isOwnedObjectPath", () => {
  it.each([
    ["another user's folder", `${OTHER}/${FILE_ID}.jpg`],
    ["a nested folder", `${OWNER}/x/${FILE_ID}.jpg`],
    ["a parent reference", `${OWNER}/../${OTHER}/${FILE_ID}.jpg`],
    ["an unknown extension", `${OWNER}/${FILE_ID}.svg`],
    ["a name that isn't a UUID", `${OWNER}/cover.jpg`],
    ["an owner prefix only", `${OWNER}x/${FILE_ID}.jpg`],
  ])("rejects %s", (_, path) => {
    expect(isOwnedObjectPath(OWNER, path)).toBe(false)
  })

  it("treats the owner id literally, not as a pattern", () => {
    expect(isOwnedObjectPath("user.1", `userX1/${FILE_ID}.jpg`)).toBe(false)
    expect(isOwnedObjectPath("user.1", `user.1/${FILE_ID}.jpg`)).toBe(true)
  })
})

describe("checkFile", () => {
  const limit = SAVING_GOAL_IMAGES.maxFileSize

  it("accepts a supported image up to the size limit", () => {
    expect(
      checkFile(SAVING_GOAL_IMAGES, { size: limit, type: "image/jpeg" })
    ).toBe(null)
  })

  it("rejects a file one byte over the limit", () => {
    expect(
      checkFile(SAVING_GOAL_IMAGES, { size: limit + 1, type: "image/jpeg" })
    ).toBe("tooLarge")
  })

  it("rejects other types, whatever their size", () => {
    expect(checkFile(SAVING_GOAL_IMAGES, { size: 10, type: "image/gif" })).toBe(
      "unsupportedType"
    )
  })
})
