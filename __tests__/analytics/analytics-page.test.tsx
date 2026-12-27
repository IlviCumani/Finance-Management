import { fireEvent, render, screen, within } from "@testing-library/react"
import { enUS } from "date-fns/locale"
import { NextIntlClientProvider, type IntlError } from "next-intl"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { AccountFlows } from "@/app/(app-layout)/analytics/_components/account-flows"
import { AnalyticsProvider } from "@/app/(app-layout)/analytics/_components/analytics-provider"
import { CashFlow } from "@/app/(app-layout)/analytics/_components/cash-flow"
import { DetailSheet } from "@/app/(app-layout)/analytics/_components/detail-sheet"
import { AnalyticsHeader } from "@/app/(app-layout)/analytics/_components/header"
import { SpendingByCategory } from "@/app/(app-layout)/analytics/_components/spending-by-category"
import { Subscriptions } from "@/app/(app-layout)/analytics/_components/subscriptions"
import { Transfers } from "@/app/(app-layout)/analytics/_components/transfers"
import { TooltipProvider } from "@/components/ui/tooltip"
import messages from "@/i18n/messages/en"
import { previousRange, toRange } from "@/lib/analytics/range"
import { buildAnalyticsSummary } from "@/lib/analytics/summary"
import type { Account } from "@/types/account/account-types"
import type { Transaction } from "@/types/transaction/transaction-types"
import {
  TransactionCategoryTypeEnum as T,
  type TransactionCategory,
} from "@/types/transaction-category/transaction-category-types"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/analytics",
}))

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12)

function account(id: string, name: string): Account {
  return {
    id,
    userId: "user-123",
    name,
    currentBalance: 0,
    currency: "ALL",
    isArchived: false,
    createdAt: "",
    updatedAt: "",
  }
}

const food: TransactionCategory = {
  id: "cat-food",
  userId: "user-123",
  name: "Food",
  type: T.EXPENSE,
  createdAt: "",
  updatedAt: "",
  isSystem: false,
}
const main = account("acc-main", "Main")
const savings = account("acc-savings", "Savings")

let nextId = 1
function tx(
  fields: Partial<Transaction> & Pick<Transaction, "transactionType">,
  date: Date
): Transaction {
  return {
    id: `tx-${nextId++}`,
    userId: "user-123",
    account: main,
    transactionCategory: null,
    transferredToAccount: null,
    name: "Row",
    amount: 0,
    createdAt: "",
    updatedAt: "",
    ...fields,
    transactionDate: date.toISOString(),
  }
}

const range = toRange(at(2026, 3, 1), at(2026, 3, 10))
const summary = buildAnalyticsSummary({
  range,
  previous: previousRange(range),
  now: at(2026, 3, 10),
  transactions: [
    tx(
      { transactionType: T.INCOME, amount: 1000, name: "Salary" },
      at(2026, 3, 2)
    ),
    tx(
      {
        transactionType: T.EXPENSE,
        amount: 200,
        name: "Groceries",
        transactionCategory: food,
      },
      at(2026, 3, 3)
    ),
    tx(
      {
        transactionType: T.TRANSFER,
        amount: 300,
        name: "To savings",
        transferredToAccount: savings,
      },
      at(2026, 3, 4)
    ),
    tx(
      {
        transactionType: T.SUBSCRIPTION,
        amount: 15,
        name: "Netflix Subscription",
      },
      at(2026, 3, 5)
    ),
  ],
  recurring: [],
  locale: enUS,
  unknownCategory: "Uncategorized",
})

function renderPage() {
  const errors: Array<IntlError> = []
  render(
    <NextIntlClientProvider
      locale="en"
      messages={messages}
      timeZone="UTC"
      onError={(error) => errors.push(error)}
    >
      <TooltipProvider>
        <AnalyticsProvider range={range} summary={summary}>
          <AnalyticsHeader />
          <CashFlow />
          <SpendingByCategory />
          <AccountFlows />
          <Transfers />
          <Subscriptions />
          <DetailSheet />
        </AnalyticsProvider>
      </TooltipProvider>
    </NextIntlClientProvider>
  )
  return errors
}

describe("analytics page", () => {
  it("renders every section without missing translations", () => {
    const errors = renderPage()
    expect(errors).toEqual([])
    expect(screen.getByText("1 Mar 2026 – 10 Mar 2026")).toBeInTheDocument()
    expect(screen.getByText("Spending by Category")).toBeInTheDocument()
    expect(screen.getByText("Transfers Between Accounts")).toBeInTheDocument()
  })

  it("opens a category's details with a filtered link", () => {
    const errors = renderPage()
    fireEvent.click(screen.getByRole("button", { name: /Food/ }))

    const sheet = screen.getByRole("dialog")
    expect(within(sheet).getByRole("heading", { name: "Food" })).toBeVisible()
    expect(within(sheet).getByText("Groceries")).toBeInTheDocument()
    expect(within(sheet).queryByText("Salary")).not.toBeInTheDocument()
    expect(
      within(sheet).getByRole("link", { name: /View all transactions/ })
    ).toHaveAttribute(
      "href",
      "/transactions?from=2026-03-01&to=2026-03-10&category=cat-food"
    )
    expect(errors).toEqual([])
  })

  it("counts a transfer into an account as money in", () => {
    const errors = renderPage()
    fireEvent.click(screen.getByRole("button", { name: /^Savings/ }))

    const sheet = screen.getByRole("dialog")
    const moneyIn = within(sheet).getByText("Money in").parentElement
    expect(moneyIn).toHaveTextContent(/ALL\s300$/)
    expect(within(sheet).getByText("To savings")).toBeInTheDocument()
    expect(errors).toEqual([])
  })

  it("opens a subscription's charges", () => {
    const errors = renderPage()
    fireEvent.click(
      screen.getByRole("button", { name: /Netflix Subscription/ })
    )

    const sheet = screen.getByRole("dialog")
    expect(within(sheet).getByText("No longer set up")).toBeInTheDocument()
    expect(
      within(sheet).getByRole("link", { name: /View all transactions/ })
    ).toHaveAttribute(
      "href",
      "/transactions?from=2026-03-01&to=2026-03-10&type=subscription&name=Netflix+Subscription"
    )
    expect(errors).toEqual([])
  })
})
