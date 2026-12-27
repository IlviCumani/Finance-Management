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

import {
  listTransactions,
  TRANSACTIONS_PAGE_SIZE,
} from "@/lib/supabase/queries/transaction"

/** Rows that all share one `created_at`, so only `id` orders them. */
function seedTransactions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `tx-${String(index).padStart(5, "0")}`,
    user_id: "user-123",
    name: `Row ${index}`,
    amount: 1,
    account_id: "acc-1",
    transferred_to_account_id: null,
    transaction_category_id: "cat-1",
    transaction_date: "2026-06-01T00:00:00.000Z",
    transaction_type: "expense",
    created_at: "2026-06-01T00:00:00.000Z",
  }))
}

describe("listTransactions paging", () => {
  beforeEach(() => {
    fake = createFakeSupabase({
      accounts: [{ id: "acc-1", user_id: "user-123", name: "Main" }],
      transaction_categories: [
        { id: "cat-1", user_id: "user-123", name: "Food", type: "expense" },
      ],
      transactions: [
        ...seedTransactions(2345),
        // Another user's row must not be counted.
        { ...seedTransactions(1)[0], id: "other", user_id: "user-999" },
      ],
    })
  })

  it("returns every row when there are more than one page", async () => {
    expect(TRANSACTIONS_PAGE_SIZE).toBeLessThan(2345)

    const { data, error } = await listTransactions()

    expect(error).toBeUndefined()
    expect(data).toHaveLength(2345)
    expect(new Set(data!.map((t) => t.id)).size).toBe(2345)
    expect(data![0].id).toBe("tx-02344")
    expect(data![2344].id).toBe("tx-00000")
  })

  it("stops after a full last page", async () => {
    fake = createFakeSupabase({
      accounts: [{ id: "acc-1", user_id: "user-123", name: "Main" }],
      transactions: seedTransactions(TRANSACTIONS_PAGE_SIZE),
    })

    const { data } = await listTransactions()

    expect(data).toHaveLength(TRANSACTIONS_PAGE_SIZE)
  })

  it("returns the error when a later page fails", async () => {
    // The first page succeeds, the second fails.
    const original = fake.client.from
    let calls = 0
    fake.client.from = ((table: string) => {
      if (table === "transactions" && ++calls === 2) {
        fake.failNext("transactions", "select", "page 2 failed")
      }
      return original(table)
    }) as typeof original

    const { data, error } = await listTransactions()

    expect(error).toBe("page 2 failed")
    expect(data).toBeUndefined()
  })
})
