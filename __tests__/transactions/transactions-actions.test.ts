import { describe, it, expect, vi, beforeEach } from "vitest"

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
  createTransaction,
  deleteTransaction,
} from "@/app/(app-layout)/transactions/actions"
import { revalidatePath } from "next/cache"

function account(id: string, currentBalance: number, userId = "user-123") {
  return { id, user_id: userId, name: id, current_balance: currentBalance }
}

function transaction(fields: Record<string, unknown>) {
  return {
    user_id: "user-123",
    name: "Seeded",
    amount: 50,
    account_id: "acc-1",
    transferred_to_account_id: null,
    transaction_category_id: "cat-1",
    transaction_date: "2026-06-01T00:00:00.000Z",
    transaction_type: "expense",
    ...fields,
  }
}

function form(entries: Record<string, string>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  return formData
}

function newTransactionForm(entries: Record<string, string>): FormData {
  return form({
    name: "Groceries",
    amount: "50",
    accountId: "acc-1",
    description: "",
    transactionCategoryId: "cat-1",
    transactionDate: "2026-06-01T00:00:00.000Z",
    transactionType: "expense",
    ...entries,
  })
}

function balanceOf(id: string) {
  return fake.row("accounts", id)?.current_balance
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear()
  fake = createFakeSupabase({
    accounts: [
      account("acc-1", 500),
      account("acc-2", 300),
      account("acc-other", 1000, "user-other"),
    ],
  })
})

describe("createTransaction", () => {
  it("debits the account for an expense and records the row for the user", async () => {
    const result = await createTransaction(newTransactionForm({}))

    expect(result).toEqual({ success: true })
    expect(balanceOf("acc-1")).toBe(450)
    expect(fake.rows("transactions")).toEqual([
      expect.objectContaining({
        user_id: "user-123",
        amount: 50,
        account_id: "acc-1",
        transferred_to_account_id: null,
        transaction_type: "expense",
      }),
    ])
    expect(revalidatePath).toHaveBeenCalledWith("/transactions")
  })

  it("credits the account for income", async () => {
    await createTransaction(
      newTransactionForm({ amount: "3000", transactionType: "income" })
    )

    expect(balanceOf("acc-1")).toBe(3500)
  })

  it("moves a transfer between the two accounts", async () => {
    await createTransaction(
      newTransactionForm({
        amount: "100",
        transactionType: "transfer",
        toAccountId: "acc-2",
      })
    )

    expect(balanceOf("acc-1")).toBe(400)
    expect(balanceOf("acc-2")).toBe(400)
    expect(fake.rows("transactions")[0].transferred_to_account_id).toBe("acc-2")
  })

  it("ignores a destination on a transaction that is not a transfer", async () => {
    await createTransaction(
      newTransactionForm({ transactionType: "income", toAccountId: "acc-2" })
    )

    expect(balanceOf("acc-1")).toBe(550)
    expect(balanceOf("acc-2")).toBe(300)
    expect(fake.rows("transactions")[0].transferred_to_account_id).toBeNull()
  })

  it("refuses another user's account and writes nothing", async () => {
    const result = await createTransaction(
      newTransactionForm({ accountId: "acc-other" })
    )

    expect(result).toEqual({ error: "translated:accountNotFound" })
    expect(balanceOf("acc-other")).toBe(1000)
    expect(fake.rows("transactions")).toEqual([])
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("does not record the row when the balance update fails", async () => {
    fake.failNext("accounts", "update", "Balance update failed")

    const result = await createTransaction(newTransactionForm({}))

    expect(result).toEqual({ error: "Balance update failed" })
    expect(balanceOf("acc-1")).toBe(500)
    expect(fake.rows("transactions")).toEqual([])
  })

  it("returns the insert error", async () => {
    fake.failNext("transactions", "insert", "Insert constraint violated")

    const result = await createTransaction(newTransactionForm({}))

    expect(result).toEqual({ error: "Insert constraint violated" })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe("deleteTransaction", () => {
  function seed(row: Record<string, unknown>) {
    fake = createFakeSupabase({
      accounts: fake.rows("accounts"),
      transactions: [transaction({ id: "tx-1", ...row })],
    })
  }

  it("restores the balance of a deleted expense", async () => {
    seed({ amount: 50, transaction_type: "expense" })

    const result = await deleteTransaction("tx-1")

    expect(result).toEqual({ success: true })
    expect(balanceOf("acc-1")).toBe(550)
    expect(fake.rows("transactions")).toEqual([])
    expect(revalidatePath).toHaveBeenCalledWith("/transactions")
  })

  it("removes a deleted income from the balance", async () => {
    seed({ amount: 200, transaction_type: "income" })

    await deleteTransaction("tx-1")

    expect(balanceOf("acc-1")).toBe(300)
  })

  it("restores the balance of a deleted subscription", async () => {
    seed({ amount: 15, transaction_type: "subscription" })

    await deleteTransaction("tx-1")

    expect(balanceOf("acc-1")).toBe(515)
  })

  it("reverses both sides of a deleted transfer", async () => {
    seed({
      amount: 100,
      transaction_type: "transfer",
      transferred_to_account_id: "acc-2",
    })

    await deleteTransaction("tx-1")

    expect(balanceOf("acc-1")).toBe(600)
    expect(balanceOf("acc-2")).toBe(200)
  })

  it("re-credits only the source of a transfer whose destination is gone", async () => {
    seed({ amount: 100, transaction_type: "transfer" })

    const result = await deleteTransaction("tx-1")

    expect(result).toEqual({ success: true })
    expect(balanceOf("acc-1")).toBe(600)
    expect(balanceOf("acc-2")).toBe(300)
  })

  it("works from the stored balance, not a copy the client holds", async () => {
    seed({ amount: 50, transaction_type: "expense" })
    await createTransaction(newTransactionForm({ amount: "20" }))
    expect(balanceOf("acc-1")).toBe(480)

    await deleteTransaction("tx-1")

    expect(balanceOf("acc-1")).toBe(530)
  })

  it("refuses another user's transaction and changes nothing", async () => {
    seed({ user_id: "user-other", account_id: "acc-other" })

    const result = await deleteTransaction("tx-1")

    expect(result).toEqual({ error: "translated:transactionNotFound" })
    expect(balanceOf("acc-other")).toBe(1000)
    expect(fake.rows("transactions")).toHaveLength(1)
  })

  it("keeps the row when the balance update fails", async () => {
    seed({ amount: 50, transaction_type: "expense" })
    fake.failNext("accounts", "update", "Balance update failed")

    const result = await deleteTransaction("tx-1")

    expect(result).toEqual({ error: "Balance update failed" })
    expect(balanceOf("acc-1")).toBe(500)
    expect(fake.rows("transactions")).toHaveLength(1)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
