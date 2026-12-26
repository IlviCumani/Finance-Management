import { addDays, subDays } from "date-fns"
import { describe, expect, it } from "vitest"

import {
  checkGoalEdit,
  checkRelease,
  checkReserve,
  createCompletionSchema,
  createImagePathsSchema,
  createSavingGoalSchema,
  parseSavingGoalFormData,
  validate,
  type SavingGoalValidationMessages,
} from "@/lib/saving-goal/saving-goal-validation"

const messages: SavingGoalValidationMessages = {
  titleRequired: "titleRequired",
  amountRequired: "amountRequired",
  amountWholeNumber: "amountWholeNumber",
  amountMin: "amountMin",
  accountRequired: "accountRequired",
  targetDatePast: "targetDatePast",
  transactionCategoryRequired: "transactionCategoryRequired",
  transactionDateRequired: "transactionDateRequired",
  transactionDateFuture: "transactionDateFuture",
  tooManyImages: "tooManyImages",
}

const goal = {
  title: "Laptop",
  description: "",
  targetAmount: "1000",
  accountId: "acc-1",
  targetDate: undefined,
  initialAmount: "",
}

describe("createSavingGoalSchema", () => {
  const create = createSavingGoalSchema(messages, "create")
  const edit = createSavingGoalSchema(messages, "edit")

  it("accepts a goal without a date or starting amount", () => {
    expect(validate(create, goal).success).toBe(true)
  })

  it.each([
    ["", "amountRequired"],
    ["10.5", "amountWholeNumber"],
    ["0", "amountMin"],
  ])("rejects the target %j with %s", (targetAmount, error) => {
    expect(validate(create, { ...goal, targetAmount })).toEqual({
      success: false,
      error,
    })
  })

  it("rejects a blank title", () => {
    expect(validate(create, { ...goal, title: "   " })).toEqual({
      success: false,
      error: "titleRequired",
    })
  })

  it("rejects a past target date when creating but keeps it when editing", () => {
    const targetDate = subDays(new Date(), 1)

    expect(validate(create, { ...goal, targetDate })).toEqual({
      success: false,
      error: "targetDatePast",
    })
    expect(validate(edit, { ...goal, targetDate }).success).toBe(true)
  })

  it("rejects a starting amount that isn't a whole number", () => {
    expect(validate(create, { ...goal, initialAmount: "5.5" })).toEqual({
      success: false,
      error: "amountWholeNumber",
    })
  })
})

describe("parseSavingGoalFormData", () => {
  it("reads the target date as a local calendar day", () => {
    const formData = new FormData()
    formData.set("targetDate", "2027-03-15")

    const parsed = parseSavingGoalFormData(formData)

    expect(parsed.targetDate?.getFullYear()).toBe(2027)
    expect(parsed.targetDate?.getMonth()).toBe(2)
    expect(parsed.targetDate?.getDate()).toBe(15)
  })

  it("treats a missing or malformed date as no date", () => {
    const formData = new FormData()
    formData.set("targetDate", "not-a-date")

    expect(parseSavingGoalFormData(formData).targetDate).toBeUndefined()
  })
})

describe("createCompletionSchema", () => {
  const schema = createCompletionSchema(messages)
  const purchase = {
    amount: "900",
    transactionCategoryId: "cat-1",
    transactionDate: new Date(),
  }

  it("accepts a purchase made today", () => {
    expect(validate(schema, purchase).success).toBe(true)
  })

  it("rejects a purchase date in the future", () => {
    expect(
      validate(schema, {
        ...purchase,
        transactionDate: addDays(new Date(), 1),
      })
    ).toEqual({ success: false, error: "transactionDateFuture" })
  })

  it("requires a category and a date", () => {
    expect(
      validate(schema, { ...purchase, transactionCategoryId: "" })
    ).toEqual({ success: false, error: "transactionCategoryRequired" })
    expect(
      validate(schema, { ...purchase, transactionDate: undefined })
    ).toEqual({ success: false, error: "transactionDateRequired" })
  })
})

describe("checkReserve", () => {
  it("allows an amount that fits both limits", () => {
    expect(checkReserve({ amount: 200, available: 200, remaining: 500 })).toBe(
      null
    )
  })

  it("quotes the available money when that is the tighter limit", () => {
    expect(
      checkReserve({ amount: 300, available: 200, remaining: 500 })
    ).toEqual({ reason: "exceedsAvailable", amount: 200 })
  })

  it("quotes what the goal still needs when that is the tighter limit", () => {
    expect(
      checkReserve({ amount: 300, available: 800, remaining: 250 })
    ).toEqual({ reason: "exceedsRemaining", amount: 250 })
  })

  it("never quotes a negative available amount", () => {
    expect(
      checkReserve({ amount: 10, available: -40, remaining: 500 })
    ).toEqual({ reason: "exceedsAvailable", amount: 0 })
  })

  it("rejects any amount once the goal is funded", () => {
    expect(checkReserve({ amount: 1, available: 800, remaining: 0 })).toEqual({
      reason: "goalFunded",
    })
  })
})

describe("checkRelease", () => {
  it("allows withdrawing up to what is saved", () => {
    expect(checkRelease({ amount: 100, saved: 100 })).toBe(null)
    expect(checkRelease({ amount: 101, saved: 100 })).toEqual({
      reason: "exceedsSaved",
      amount: 100,
    })
  })
})

describe("checkGoalEdit", () => {
  const active = {
    status: "active" as const,
    accountId: "acc-1",
    savedAmount: 300,
  }

  it("allows lowering the target down to what is saved", () => {
    expect(
      checkGoalEdit(active, { targetAmount: 300, accountId: "acc-1" })
    ).toBe(null)
  })

  it("rejects a target below what is saved", () => {
    expect(
      checkGoalEdit(active, { targetAmount: 299, accountId: "acc-1" })
    ).toEqual({ reason: "targetBelowSaved", amount: 300 })
  })

  it("locks the account once money is set aside", () => {
    expect(
      checkGoalEdit(active, { targetAmount: 500, accountId: "acc-2" })
    ).toEqual({ reason: "accountLocked" })
    expect(
      checkGoalEdit(
        { ...active, savedAmount: 0 },
        { targetAmount: 500, accountId: "acc-2" }
      )
    ).toBe(null)
  })

  it("rejects editing a purchased goal", () => {
    expect(
      checkGoalEdit(
        { ...active, status: "completed" },
        { targetAmount: 500, accountId: "acc-1" }
      )
    ).toEqual({ reason: "goalNotActive" })
  })
})

describe("createImagePathsSchema", () => {
  const schema = createImagePathsSchema(messages)
  const paths = (count: number) =>
    Array.from({ length: count }, (_, i) => `user-123/${i}.jpg`)

  it("accepts up to five images", () => {
    expect(validate(schema, paths(5)).success).toBe(true)
    expect(validate(schema, paths(6))).toEqual({
      success: false,
      error: "tooManyImages",
    })
  })

  it("rejects the same image twice", () => {
    expect(validate(schema, ["user-123/a.jpg", "user-123/a.jpg"]).success).toBe(
      false
    )
  })
})
