import { describe, expect, it } from "vitest"

import {
  ACCOUNT_IDS,
  BIKE,
  budgetStatus,
  BUDGETS,
  changeFor,
  currentBalance,
  EXAMPLE_TRANSACTIONS,
  EXPENSES,
  formatChange,
  formatEuros,
  goalExample,
  MAX_BIKE_SAVED,
  MONTHLY_EXPENSES,
  MONTHLY_INCOME,
  totalBalance,
  TRIP,
} from "@/components/page-status/landing-page/lib/sample-data"
import en from "@/i18n/messages/en"
import sq from "@/i18n/messages/sq"

function keysOf(value: object, prefix = ""): Array<string> {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" && child !== null
      ? keysOf(child, `${prefix}${key}.`)
      : `${prefix}${key}`
  )
}

describe("landing page example", () => {
  it("explains this month's balances with this month's transactions", () => {
    expect(totalBalance() - totalBalance(1)).toBe(
      MONTHLY_INCOME - MONTHLY_EXPENSES
    )
  })

  it("shows the same spending in budgets and on the dashboard", () => {
    for (const { id, spent } of BUDGETS) {
      expect(EXPENSES.find((expense) => expense.id === id)?.amount).toBe(spent)
    }
  })

  it("covers every budget state", () => {
    const states = BUDGETS.map(
      ({ spent, limit }) => budgetStatus(spent, limit).status
    )
    expect(states).toEqual(["ok", "near", "over"])
  })

  it("keeps the total unchanged by a transfer", () => {
    const transfer = EXAMPLE_TRANSACTIONS.find(({ id }) => id === "transfer")!
    const changes = ACCOUNT_IDS.map((id) => changeFor(transfer, id))
    expect(changes).toEqual([-300, 300, 0])
  })
})

describe("goalExample", () => {
  it("lowers what is available, not the balance, when money is set aside", () => {
    const { balance, available } = goalExample(BIKE.saved, false)
    expect(balance).toBe(currentBalance("everyday"))
    expect(available).toBe(balance - TRIP.saved - BIKE.saved)
  })

  it("lowers the balance by the price once the goal is purchased", () => {
    const { balance, bikeReserved, available } = goalExample(BIKE.saved, true)
    expect(balance).toBe(currentBalance("everyday") - BIKE.target)
    expect(bikeReserved).toBe(0)
    expect(available).toBe(balance - TRIP.saved)
  })

  it("never lets the reader set aside more than the account holds", () => {
    expect(MAX_BIKE_SAVED).toBe(BIKE.target)
    expect(goalExample(MAX_BIKE_SAVED, false).available).toBeGreaterThan(0)
    expect(goalExample(MAX_BIKE_SAVED, false).pace.kind).toBe("funded")
  })
})

describe("euro formatting", () => {
  it("keeps the sign in front of the symbol", () => {
    expect(formatEuros(2400)).toBe("€2,400")
    expect(formatChange(300)).toBe("+€300")
    expect(formatChange(-300)).toBe("−€300")
  })
})

describe("landing page messages", () => {
  it("has the same keys in English and Albanian", () => {
    expect(keysOf(sq.landing)).toEqual(keysOf(en.landing))
  })
})
