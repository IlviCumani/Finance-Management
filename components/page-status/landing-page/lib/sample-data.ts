import { balanceChanges } from "@/lib/transaction/balance"
import {
  availableBalance,
  maxReservable,
  monthlyPace,
} from "@/lib/saving-goal/progress"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

/**
 * One made-up person, used in every example on the landing page. The figures
 * have to agree with each other: `__tests__/landing/sample-data.test.ts` checks
 * that this month's transactions explain this month's balances.
 */

export type AccountId = "everyday" | "savings" | "cash"

export const ACCOUNT_IDS: Array<AccountId> = ["everyday", "savings", "cash"]

/** End-of-month balances, oldest first. The last one is today's balance. */
export const BALANCE_HISTORY: Record<AccountId, Array<number>> = {
  everyday: [1480, 1760, 1590, 2050, 2016, 2400],
  savings: [3700, 4000, 4300, 4600, 4900, 5200],
  cash: [220, 140, 260, 200, 140, 180],
}

export function currentBalance(id: AccountId): number {
  return BALANCE_HISTORY[id][BALANCE_HISTORY[id].length - 1]
}

export function totalBalance(monthsAgo = 0): number {
  return ACCOUNT_IDS.reduce(
    (sum, id) =>
      sum + BALANCE_HISTORY[id][BALANCE_HISTORY[id].length - 1 - monthsAgo],
    0
  )
}

export const MONTHLY_INCOME = 1850

export const EXPENSES = [
  { id: "groceries", amount: 212 },
  { id: "eatingOut", amount: 164 },
  { id: "home", amount: 148 },
  { id: "transport", amount: 96 },
] as const

export const BUDGETS = [
  { id: "groceries", spent: 212, limit: 300 },
  { id: "eatingOut", spent: 164, limit: 180 },
  { id: "transport", spent: 96, limit: 80 },
] as const

export const SUBSCRIPTIONS = [
  { id: "rent", amount: 450, frequency: "monthly" },
  { id: "gym", amount: 30, frequency: "monthly" },
  { id: "phone", amount: 15, frequency: "monthly" },
  { id: "music", amount: 11, frequency: "monthly" },
] as const

export type SubscriptionId = (typeof SUBSCRIPTIONS)[number]["id"]

export function sumAmounts(items: ReadonlyArray<{ amount: number }>): number {
  return items.reduce((sum, { amount }) => sum + amount, 0)
}

export const MONTHLY_EXPENSES = sumAmounts(EXPENSES) + sumAmounts(SUBSCRIPTIONS)

/** Same thresholds as the budget cards in the app. */
export function budgetStatus(spent: number, limit: number) {
  const percent = Math.round((spent / limit) * 100)
  if (percent > 100) return { percent, status: "over" as const }
  if (percent >= 80) return { percent, status: "near" as const }
  return { percent, status: "ok" as const }
}

type ExampleTransaction = {
  id: "salary" | "groceries" | "transfer"
  type: TransactionCategoryTypeEnum
  amount: number
  accountId: AccountId
  toAccountId?: AccountId
}

export const EXAMPLE_TRANSACTIONS: Array<ExampleTransaction> = [
  {
    id: "transfer",
    type: TransactionCategoryTypeEnum.TRANSFER,
    amount: 300,
    accountId: "everyday",
    toAccountId: "savings",
  },
  {
    id: "salary",
    type: TransactionCategoryTypeEnum.INCOME,
    amount: MONTHLY_INCOME,
    accountId: "everyday",
  },
  {
    id: "groceries",
    type: TransactionCategoryTypeEnum.EXPENSE,
    amount: 64,
    accountId: "cash",
  },
]

/** How much a transaction changes each account, by the app's own rule. */
export function changeFor(
  transaction: ExampleTransaction,
  account: AccountId
): number {
  const change = balanceChanges({
    transactionType: transaction.type,
    amount: transaction.amount,
    accountId: transaction.accountId,
    toAccountId: transaction.toAccountId,
  }).find(({ accountId }) => accountId === account)
  return change?.delta ?? 0
}

export const TRIP = { saved: 640 }
export const BIKE = { target: 800, saved: 520, targetDate: "2027-10-31" }
/** The day the example takes place, so the page reads the same all year. */
const EXAMPLE_TODAY = new Date(2027, 5, 30)

/** The everyday account while the reader sets money aside for the bike. */
export function goalExample(bikeSaved: number, isPurchased: boolean) {
  const opening = currentBalance("everyday")
  const balance = isPurchased ? opening - BIKE.target : opening
  const bikeReserved = isPurchased ? 0 : bikeSaved
  const remaining = BIKE.target - bikeSaved
  return {
    balance,
    bikeReserved,
    available: availableBalance(balance, TRIP.saved + bikeReserved),
    pace: monthlyPace(remaining, BIKE.targetDate, EXAMPLE_TODAY),
  }
}

/** The most the reader can set aside: what is free, up to the price. */
export const MAX_BIKE_SAVED = maxReservable(
  availableBalance(currentBalance("everyday"), TRIP.saved),
  BIKE.target
)

export function formatEuros(amount: number): string {
  const digits = new Intl.NumberFormat("en-US").format(Math.abs(amount))
  return `${amount < 0 ? "−" : ""}€${digits}`
}

export function formatChange(amount: number): string {
  return amount > 0 ? `+${formatEuros(amount)}` : formatEuros(amount)
}
