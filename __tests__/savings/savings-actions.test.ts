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

import {
  completeSavingGoal,
  createSavingGoal,
  deleteSavingGoal,
  releaseSavingGoalFunds,
  reserveSavingGoalFunds,
  updateSavingGoal,
} from "@/app/(app-layout)/savings/actions"
import { completeGoal } from "@/lib/supabase/mutations/saving-goal"
import { listSavingGoals } from "@/lib/supabase/queries/saving-goal"
import { getUserDb } from "@/lib/supabase/user-db"
import { revalidatePath } from "next/cache"

const USER = "user-123"

function account(id: string, currentBalance: number, userId = USER) {
  return {
    id,
    user_id: userId,
    name: id,
    current_balance: currentBalance,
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

let allocationId = 0
function allocation(goalId: string, amount: number, type = "reserve") {
  return {
    id: `seed-allocation-${allocationId++}`,
    user_id: USER,
    saving_goal_id: goalId,
    amount,
    type,
    note: null,
    created_at: "2026-12-02T00:00:00.000Z",
  }
}

function form(entries: Record<string, string>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  return formData
}

function goalForm(entries: Record<string, string> = {}) {
  return form({
    title: "Laptop",
    description: "",
    targetAmount: "1000",
    accountId: "acc-1",
    targetDate: "",
    initialAmount: "",
    ...entries,
  })
}

function purchaseForm(entries: Record<string, string> = {}) {
  return form({
    goalId: "goal-1",
    amount: "900",
    transactionCategoryId: "cat-expense",
    transactionDate: "2026-12-20T10:00:00.000Z",
    ...entries,
  })
}

function seed(tables: Record<string, Array<Record<string, unknown>>> = {}) {
  fake = createFakeSupabase({
    accounts: [account("acc-1", 500), account("acc-2", 300)],
    transaction_categories: [
      { id: "cat-expense", user_id: USER, type: "expense" },
      { id: "cat-income", user_id: USER, type: "income" },
    ],
    ...tables,
  })
}

const balanceOf = (id: string) => fake.row("accounts", id)?.current_balance

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear()
  seed()
})

describe("createSavingGoal", () => {
  it("stores the goal and sets the starting amount aside without touching the balance", async () => {
    const result = await createSavingGoal(
      goalForm({ initialAmount: "200", targetDate: "2027-06-01" })
    )

    expect(result).toEqual({ success: true })
    const [stored] = fake.rows("saving_goals")
    expect(stored).toMatchObject({
      user_id: USER,
      account_id: "acc-1",
      title: "Laptop",
      target_amount: 1000,
      target_date: "2027-06-01",
      description: null,
    })
    expect(fake.rows("saving_goal_allocations")).toEqual([
      expect.objectContaining({
        user_id: USER,
        saving_goal_id: stored.id,
        amount: 200,
        type: "reserve",
      }),
    ])
    expect(balanceOf("acc-1")).toBe(500)
    expect(revalidatePath).toHaveBeenCalledWith("/savings")
  })

  it("rejects a starting amount above what the account has available", async () => {
    seed({
      saving_goals: [goal("goal-1")],
      saving_goal_allocations: [allocation("goal-1", 300)],
    })

    const result = await createSavingGoal(goalForm({ initialAmount: "250" }))

    expect(result).toEqual({ error: "translated:exceedsAvailable" })
    expect(fake.rows("saving_goals")).toHaveLength(1)
    expect(fake.rows("saving_goal_allocations")).toHaveLength(1)
  })

  it("rejects another user's account", async () => {
    seed({ accounts: [account("acc-other", 1000, "user-other")] })

    const result = await createSavingGoal(goalForm({ accountId: "acc-other" }))

    expect(result).toEqual({ error: "translated:accountNotFound" })
    expect(fake.rows("saving_goals")).toEqual([])
  })

  it("removes the goal again if its starting amount can't be stored", async () => {
    fake.failNext("saving_goal_allocations", "insert", "insert failed")

    const result = await createSavingGoal(goalForm({ initialAmount: "100" }))

    expect(result).toEqual({ error: "insert failed" })
    expect(fake.rows("saving_goals")).toEqual([])
  })
})

describe("reserveSavingGoalFunds", () => {
  it("counts money already set aside by other goals on the account", async () => {
    seed({
      saving_goals: [goal("goal-1"), goal("goal-2")],
      saving_goal_allocations: [allocation("goal-2", 400)],
    })

    const tooMuch = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "101", note: "" })
    )
    const exact = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "100", note: "  birthday  " })
    )

    expect(tooMuch).toEqual({ error: "translated:exceedsAvailable" })
    expect(exact).toEqual({ success: true })
    expect(fake.rows("saving_goal_allocations")).toContainEqual(
      expect.objectContaining({
        saving_goal_id: "goal-1",
        amount: 100,
        type: "reserve",
        note: "birthday",
      })
    )
    expect(balanceOf("acc-1")).toBe(500)
  })

  it("ignores money held by purchased goals", async () => {
    seed({
      saving_goals: [goal("goal-1"), goal("goal-old", { status: "completed" })],
      saving_goal_allocations: [allocation("goal-old", 500)],
    })

    const result = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "500", note: "" })
    )

    expect(result).toEqual({ success: true })
  })

  it("won't take a goal past its target", async () => {
    seed({
      saving_goals: [goal("goal-1", { target_amount: 300 })],
      saving_goal_allocations: [allocation("goal-1", 250)],
    })

    const result = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "60", note: "" })
    )

    expect(result).toEqual({ error: "translated:exceedsRemaining" })
  })

  it("rejects a purchased goal", async () => {
    seed({ saving_goals: [goal("goal-1", { status: "completed" })] })

    const result = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "10", note: "" })
    )

    expect(result).toEqual({ error: "translated:goalNotActive" })
    expect(fake.rows("saving_goal_allocations")).toEqual([])
  })

  it("can't reach another user's goal", async () => {
    seed({ saving_goals: [goal("goal-1", { user_id: "user-other" })] })

    const result = await reserveSavingGoalFunds(
      form({ goalId: "goal-1", amount: "10", note: "" })
    )

    expect(result).toEqual({ error: "translated:goalNotFound" })
  })
})

describe("releaseSavingGoalFunds", () => {
  it("withdraws up to what the goal holds", async () => {
    seed({
      saving_goals: [goal("goal-1")],
      saving_goal_allocations: [
        allocation("goal-1", 300),
        allocation("goal-1", 100, "release"),
      ],
    })

    const tooMuch = await releaseSavingGoalFunds(
      form({ goalId: "goal-1", amount: "201", note: "" })
    )
    const exact = await releaseSavingGoalFunds(
      form({ goalId: "goal-1", amount: "200", note: "" })
    )

    expect(tooMuch).toEqual({ error: "translated:exceedsSaved" })
    expect(exact).toEqual({ success: true })
    expect(fake.rows("saving_goal_allocations").at(-1)).toMatchObject({
      amount: 200,
      type: "release",
      note: null,
    })
  })
})

describe("updateSavingGoal", () => {
  beforeEach(() => {
    seed({
      saving_goals: [goal("goal-1")],
      saving_goal_allocations: [allocation("goal-1", 300)],
    })
  })

  it("updates the goal's fields", async () => {
    const result = await updateSavingGoal(
      goalForm({
        id: "goal-1",
        title: "Gaming laptop",
        targetAmount: "1500",
        targetDate: "2027-01-31",
        description: "16GB",
      })
    )

    expect(result).toEqual({ success: true })
    expect(fake.row("saving_goals", "goal-1")).toMatchObject({
      title: "Gaming laptop",
      target_amount: 1500,
      target_date: "2027-01-31",
      description: "16GB",
    })
  })

  it("rejects a target below what is saved", async () => {
    const result = await updateSavingGoal(
      goalForm({ id: "goal-1", targetAmount: "299" })
    )

    expect(result).toEqual({ error: "translated:targetBelowSaved" })
    expect(fake.row("saving_goals", "goal-1")?.target_amount).toBe(1000)
  })

  it("rejects moving a goal with money set aside to another account", async () => {
    const result = await updateSavingGoal(
      goalForm({ id: "goal-1", accountId: "acc-2" })
    )

    expect(result).toEqual({ error: "translated:accountLocked" })
    expect(fake.row("saving_goals", "goal-1")?.account_id).toBe("acc-1")
  })

  it("moves a goal with nothing set aside", async () => {
    seed({ saving_goals: [goal("goal-1")] })

    const result = await updateSavingGoal(
      goalForm({ id: "goal-1", accountId: "acc-2" })
    )

    expect(result).toEqual({ success: true })
    expect(fake.row("saving_goals", "goal-1")?.account_id).toBe("acc-2")
  })
})

describe("completeSavingGoal", () => {
  beforeEach(() => {
    seed({
      saving_goals: [goal("goal-1", { title: "Laptop" })],
      saving_goal_allocations: [allocation("goal-1", 400)],
    })
  })

  it("records the price as an expense, so only now does the balance go down", async () => {
    const result = await completeSavingGoal(purchaseForm())

    expect(result).toEqual({ success: true })
    expect(balanceOf("acc-1")).toBe(-400)
    expect(fake.rows("transactions")).toEqual([
      expect.objectContaining({
        user_id: USER,
        name: "Laptop",
        amount: 900,
        account_id: "acc-1",
        transaction_category_id: "cat-expense",
        transaction_type: "expense",
        transaction_date: "2026-12-20T10:00:00.000Z",
      }),
    ])
    expect(fake.row("saving_goals", "goal-1")).toMatchObject({
      status: "completed",
      completed_at: expect.any(String),
    })
    expect(revalidatePath).toHaveBeenCalledWith("/transactions")
  })

  it("charges once when submitted twice", async () => {
    await completeSavingGoal(purchaseForm())
    const second = await completeSavingGoal(purchaseForm())

    expect(second).toEqual({ error: "translated:goalNotActive" })
    expect(fake.rows("transactions")).toHaveLength(1)
    expect(balanceOf("acc-1")).toBe(-400)
  })

  it("doesn't charge a goal another request completed in the meantime", async () => {
    // Both requests read the goal while it was still active.
    const db = await getUserDb()
    const staleRow = goal("goal-1", { title: "Laptop" })
    const purchase = {
      amount: 900,
      transactionCategoryId: "cat-expense",
      transactionDate: "2026-12-20T10:00:00.000Z",
    }

    const first = await completeGoal(db, staleRow, purchase)
    const second = await completeGoal(db, staleRow, purchase)

    expect(first.error).toBeNull()
    expect(second.error).toEqual({ message: "translated:goalNotActive" })
    expect(fake.rows("transactions")).toHaveLength(1)
  })

  it("rejects a category that isn't an expense", async () => {
    const result = await completeSavingGoal(
      purchaseForm({ transactionCategoryId: "cat-income" })
    )

    expect(result).toEqual({ error: "translated:transactionCategoryInvalid" })
    expect(fake.row("saving_goals", "goal-1")?.status).toBe("active")
    expect(fake.rows("transactions")).toEqual([])
  })

  it("puts the goal back to active when the expense can't be recorded", async () => {
    fake.failNext("transactions", "insert", "insert failed")

    const result = await completeSavingGoal(purchaseForm())

    expect(result).toEqual({ error: "insert failed" })
    expect(fake.row("saving_goals", "goal-1")).toMatchObject({
      status: "active",
      completed_at: null,
    })
  })

  it("releases the reservation, so the account's money is available again", async () => {
    await completeSavingGoal(purchaseForm({ amount: "100" }))

    // 500 - 100 paid = 400 left, none of it reserved any more.
    const result = await createSavingGoal(goalForm({ initialAmount: "400" }))

    expect(result).toEqual({ success: true })
  })
})

describe("deleteSavingGoal", () => {
  it("frees the money the goal had set aside", async () => {
    seed({
      saving_goals: [goal("goal-1")],
      saving_goal_allocations: [allocation("goal-1", 500)],
    })

    await deleteSavingGoal("goal-1")
    const result = await createSavingGoal(goalForm({ initialAmount: "500" }))

    expect(fake.row("saving_goals", "goal-1")).toBeUndefined()
    expect(result).toEqual({ success: true })
  })

  it("doesn't delete another user's goal", async () => {
    seed({ saving_goals: [goal("goal-1", { user_id: "user-other" })] })

    await deleteSavingGoal("goal-1")

    expect(fake.row("saving_goals", "goal-1")).toBeDefined()
  })
})

describe("listSavingGoals", () => {
  it("computes saved amounts and flags goals whose account can't cover them", async () => {
    seed({
      accounts: [account("acc-1", 100), account("acc-2", 300)],
      saving_goals: [
        goal("goal-1"),
        goal("goal-2"),
        goal("goal-done", { status: "completed" }),
        goal("goal-safe", { account_id: "acc-2" }),
      ],
      saving_goal_allocations: [
        allocation("goal-1", 100),
        allocation("goal-1", 20, "release"),
        allocation("goal-2", 50),
        allocation("goal-done", 1000),
        allocation("goal-safe", 300),
      ],
    })

    const { data } = await listSavingGoals()
    const byId = new Map(data?.map((g) => [g.id, g]))

    // acc-1 holds 100 but its active goals reserve 80 + 50 = 130.
    expect(byId.get("goal-1")).toMatchObject({
      savedAmount: 80,
      isUnderfunded: true,
    })
    expect(byId.get("goal-1")?.allocations).toHaveLength(2)
    expect(byId.get("goal-2")?.isUnderfunded).toBe(true)
    expect(byId.get("goal-done")?.isUnderfunded).toBe(false)
    expect(byId.get("goal-safe")).toMatchObject({
      savedAmount: 300,
      isUnderfunded: false,
      account: expect.objectContaining({ id: "acc-2" }),
    })
  })
})
