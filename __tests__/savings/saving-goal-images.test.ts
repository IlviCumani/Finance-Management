import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  createFakeSupabase,
  type FakeSupabase,
} from "@/__tests__/helpers/fake-supabase"

let fake: FakeSupabase

vi.mock("@/lib/supabase/actions", () => ({
  createActionClient: async () => fake.client,
}))

vi.mock("@/lib/require-user", () => ({
  requireUser: async () => ({ id: "user-123", email: "test@example.com" }),
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => `translated:${key}`,
}))

import { deleteAccount } from "@/app/(app-layout)/accounts/actions"
import {
  createSavingGoal,
  deleteSavingGoal,
  updateSavingGoal,
} from "@/app/(app-layout)/savings/actions"
import { listSavingGoals } from "@/lib/supabase/queries/saving-goal"

const USER = "user-123"
const BUCKET = "saving-goal-images"

/** A path in the user's folder, as the browser would upload it. */
const path = (n: number, owner = USER) =>
  `${owner}/00000000-0000-4000-8000-00000000000${n}.jpg`

function account(id: string) {
  return {
    id,
    user_id: USER,
    name: id,
    current_balance: 500,
    currency: "ALL",
    is_archived: false,
  }
}

function goal(id: string, fields: Record<string, unknown> = {}) {
  return {
    id,
    user_id: USER,
    account_id: "acc-1",
    title: id,
    description: null,
    target_amount: 1000,
    target_date: null,
    status: "active",
    completed_at: null,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...fields,
  }
}

function image(id: string, goalId: string, storagePath: string, position = 0) {
  return {
    id,
    user_id: USER,
    saving_goal_id: goalId,
    storage_path: storagePath,
    position,
    created_at: "2026-12-02T00:00:00.000Z",
  }
}

function goalForm(fields: Record<string, string>, imagePaths: Array<string>) {
  const formData = new FormData()
  const entries = {
    title: "Laptop",
    description: "",
    targetAmount: "1000",
    accountId: "acc-1",
    targetDate: "",
    initialAmount: "",
    ...fields,
  }
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  for (const imagePath of imagePaths) {
    formData.append("imagePaths", imagePath)
  }
  return formData
}

function seed(
  tables: Record<string, Array<Record<string, unknown>>> = {},
  objects: Array<string> = []
) {
  fake = createFakeSupabase(
    { accounts: [account("acc-1"), account("acc-2")], ...tables },
    { [BUCKET]: objects }
  )
}

const storedImages = (goalId: string) =>
  fake
    .rows("saving_goal_images")
    .filter((row) => row.saving_goal_id === goalId)
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map((row) => row.storage_path)

beforeEach(() => seed())

describe("createSavingGoal with images", () => {
  it("stores the uploaded paths in the order given, first as the cover", async () => {
    seed({}, [path(1), path(2)])

    const result = await createSavingGoal(goalForm({}, [path(2), path(1)]))

    expect(result).toEqual({ success: true })
    const [created] = fake.rows("saving_goals")
    expect(storedImages(created.id as string)).toEqual([path(2), path(1)])
    expect(fake.rows("saving_goal_images")[0]).toMatchObject({
      user_id: USER,
      saving_goal_id: created.id,
    })
  })

  it.each([
    ["a path in another user's folder", path(1, "user-other")],
    ["a path that was never uploaded", path(9)],
    ["a crafted path", `${USER}/../user-other/secret.jpg`],
  ])("rejects %s and creates nothing", async (_, imagePath) => {
    seed({}, [path(1, "user-other")])

    const result = await createSavingGoal(goalForm({}, [imagePath]))

    expect(result).toEqual({ error: "translated:imageNotFound" })
    expect(fake.rows("saving_goals")).toEqual([])
    expect(fake.rows("saving_goal_images")).toEqual([])
  })

  it("rejects more than five images", async () => {
    const paths = [1, 2, 3, 4, 5, 6].map((n) => path(n))
    seed({}, paths)

    const result = await createSavingGoal(goalForm({}, paths))

    expect(result).toEqual({ error: "translated:tooManyImages" })
    expect(fake.rows("saving_goals")).toEqual([])
  })
})

describe("updateSavingGoal images", () => {
  beforeEach(() => {
    seed(
      {
        saving_goals: [goal("goal-1")],
        saving_goal_images: [
          image("img-1", "goal-1", path(1), 0),
          image("img-2", "goal-1", path(2), 1),
        ],
      },
      [path(1), path(2), path(3)]
    )
  })

  it("reorders, adds and removes images, deleting removed files", async () => {
    // path(1) moves from the cover to second place, path(2) goes, path(3) is new.
    const result = await updateSavingGoal(
      goalForm({ id: "goal-1" }, [path(3), path(1)])
    )

    expect(result).toEqual({ success: true })
    expect(storedImages("goal-1")).toEqual([path(3), path(1)])
    expect(fake.row("saving_goal_images", "img-1")?.position).toBe(1)
    expect(fake.objects(BUCKET)).not.toContain(path(2))
    expect(fake.objects(BUCKET)).toContain(path(1))
  })

  it("changes nothing when a new path isn't usable", async () => {
    const result = await updateSavingGoal(
      goalForm({ id: "goal-1", title: "Renamed" }, [path(9)])
    )

    expect(result).toEqual({ error: "translated:imageNotFound" })
    expect(storedImages("goal-1")).toEqual([path(1), path(2)])
    expect(fake.objects(BUCKET)).toContain(path(1))
    expect(fake.row("saving_goals", "goal-1")?.title).toBe("goal-1")
  })

  it("keeps working when a removed file can't be deleted from storage", async () => {
    fake.failNext(`storage:${BUCKET}`, "delete", "storage down")

    const result = await updateSavingGoal(goalForm({ id: "goal-1" }, []))

    expect(result).toEqual({ success: true })
    expect(storedImages("goal-1")).toEqual([])
  })
})

describe("deleting goals and accounts", () => {
  beforeEach(() => {
    seed(
      {
        saving_goals: [goal("goal-1"), goal("goal-2", { account_id: "acc-2" })],
        saving_goal_images: [
          image("img-1", "goal-1", path(1)),
          image("img-2", "goal-2", path(2)),
        ],
      },
      [path(1), path(2)]
    )
  })

  it("deleting a goal deletes its image files only", async () => {
    const result = await deleteSavingGoal("goal-1")

    expect(result).toEqual({ success: true })
    expect(fake.objects(BUCKET)).toEqual([path(2)])
  })

  it("keeps the files when the goal can't be deleted", async () => {
    fake.failNext("saving_goals", "delete", "delete failed")

    const result = await deleteSavingGoal("goal-1")

    expect(result).toEqual({ error: "delete failed" })
    expect(fake.objects(BUCKET)).toEqual([path(1), path(2)])
  })

  it("deleting an account deletes the image files of its goals", async () => {
    const result = await deleteAccount("acc-2")

    expect(result).toEqual({ success: true })
    expect(fake.row("accounts", "acc-2")).toBeUndefined()
    expect(fake.objects(BUCKET)).toEqual([path(1)])
  })
})

describe("listSavingGoals images", () => {
  it("returns images in order with signed links, and null for a missing file", async () => {
    seed(
      {
        saving_goals: [goal("goal-1")],
        saving_goal_images: [
          image("img-b", "goal-1", path(2), 1),
          image("img-a", "goal-1", path(1), 0),
        ],
      },
      [path(1)]
    )

    const { data } = await listSavingGoals()

    expect(data?.[0].images).toEqual([
      { id: "img-a", path: path(1), url: `signed:${path(1)}`, position: 0 },
      { id: "img-b", path: path(2), url: null, position: 1 },
    ])
  })

  it("still lists goals when links can't be created", async () => {
    seed(
      {
        saving_goals: [goal("goal-1")],
        saving_goal_images: [image("img-a", "goal-1", path(1))],
      },
      [path(1)]
    )
    fake.failNext(`storage:${BUCKET}`, "select", "storage down")

    const { data, error } = await listSavingGoals()

    expect(error).toBeUndefined()
    expect(data?.[0].images[0].url).toBeNull()
  })
})
