import { describe, expect, it } from "vitest"

import {
  availableBalance,
  maxReservable,
  monthlyPace,
  progressPercent,
  reservedByAccount,
  savedAmount,
} from "@/lib/saving-goal/progress"

const today = new Date(2026, 11, 26, 15, 30)

describe("savedAmount", () => {
  it("adds reservations and subtracts releases", () => {
    expect(
      savedAmount([
        { amount: 300, type: "reserve" },
        { amount: 120, type: "release" },
        { amount: 50, type: "reserve" },
      ])
    ).toBe(230)
  })

  it("is 0 with no allocations", () => {
    expect(savedAmount([])).toBe(0)
  })
})

describe("reservedByAccount", () => {
  it("sums active goals per account and ignores completed ones", () => {
    const reserved = reservedByAccount([
      { accountId: "acc-1", status: "active", savedAmount: 100 },
      { accountId: "acc-1", status: "active", savedAmount: 40 },
      { accountId: "acc-1", status: "completed", savedAmount: 999 },
      { accountId: "acc-2", status: "active", savedAmount: 10 },
    ])

    expect(reserved.get("acc-1")).toBe(140)
    expect(reserved.get("acc-2")).toBe(10)
  })
})

describe("availableBalance and maxReservable", () => {
  it("is the balance minus what is reserved, and can go negative", () => {
    expect(availableBalance(500, 200)).toBe(300)
    expect(availableBalance(100, 150)).toBe(-50)
  })

  it("is limited by both the available money and what the goal still needs", () => {
    expect(maxReservable(300, 1000)).toBe(300)
    expect(maxReservable(300, 120)).toBe(120)
    expect(maxReservable(-50, 120)).toBe(0)
  })
})

describe("progressPercent", () => {
  it("stays between 0 and 100", () => {
    expect(progressPercent(250, 1000)).toBe(25)
    expect(progressPercent(1200, 1000)).toBe(100)
    expect(progressPercent(0, 0)).toBe(0)
  })
})

describe("monthlyPace", () => {
  it("is funded when nothing is missing, whatever the date", () => {
    expect(monthlyPace(0, "2020-01-01", today)).toEqual({ kind: "funded" })
  })

  it("has no deadline without a target date", () => {
    expect(monthlyPace(500, null, today)).toEqual({ kind: "noDeadline" })
  })

  it("is overdue once the target date has passed", () => {
    expect(monthlyPace(500, "2026-12-25", today)).toEqual({ kind: "overdue" })
  })

  it("counts today's date as not yet passed, with at least one month", () => {
    expect(monthlyPace(500, "2026-12-26", today)).toEqual({
      kind: "onTrack",
      perMonth: 500,
      monthsLeft: 1,
    })
  })

  it("splits the rest over the calendar months left, rounding up", () => {
    // December to March is three month boundaries: 1000 / 3 = 333.33...
    expect(monthlyPace(1000, "2027-03-15", today)).toEqual({
      kind: "onTrack",
      perMonth: 334,
      monthsLeft: 3,
    })
  })
})
