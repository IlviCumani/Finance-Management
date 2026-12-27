import { endOfMonth, startOfMonth, subMonths } from "date-fns"
import { enUS, sq } from "date-fns/locale"
import { getLocale, getTranslations } from "next-intl/server"

import { progressPercent } from "@/lib/saving-goal/progress"
import { listAccounts } from "@/lib/supabase/queries/account"
import { listBudgetCategories } from "@/lib/supabase/queries/budget"
import { listSavingGoals } from "@/lib/supabase/queries/saving-goal"
import { listTransactions } from "@/lib/supabase/queries/transaction"
import { getTotalBudget } from "@/lib/supabase/queries/user-profile"
import type { QueryResult } from "@/lib/supabase/result"
import type { Account } from "@/types/account/account-types"
import type { BudgetCategory } from "@/types/budget/budget-types"
import {
  SavingGoalStatus,
  type SavingGoal,
} from "@/types/saving-goal/saving-goal-types"
import { TransactionCategoryTypeEnum } from "@/types/transaction-category/transaction-category-types"

import { PERIOD_KEYS, PERIOD_MONTHS, type PeriodKey } from "./period"
import { buildPeriodSummary, type PeriodSummary } from "./period-summary"

export type DashboardData = {
  periods: Record<PeriodKey, PeriodSummary>
  /** Budgets always cover the current month, as on the budgets page. */
  budgets: { totalBudget: number; categories: Array<BudgetCategory> }
  /** Active goals, closest to their target first. */
  goals: Array<SavingGoal>
  /** `subscription` transactions recorded this month. */
  subscriptions: {
    items: Array<{ id: string; name: string; amount: number }>
    total: number
  }
  accounts: Array<Account>
}

/** The longest period, plus the same span before it to compare with. */
const MONTHS_LOADED = PERIOD_MONTHS.year * 2

/**
 * Loads everything the dashboard shows and computes the figures of every
 * period, so switching periods needs no further request.
 */
export async function getDashboardData(
  now: Date
): Promise<QueryResult<DashboardData>> {
  const [accounts, transactions, budgetCategories, totalBudget, goals] =
    await Promise.all([
      listAccounts({ includeArchived: true }),
      // No upper bound: the balance history must undo future-dated rows too.
      listTransactions({
        from: startOfMonth(subMonths(now, MONTHS_LOADED - 1)),
      }),
      listBudgetCategories(),
      getTotalBudget(),
      listSavingGoals(),
    ])

  const error =
    accounts.error ??
    transactions.error ??
    budgetCategories.error ??
    totalBudget.error ??
    goals.error
  if (error !== undefined) {
    return { error }
  }

  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("dashboard.actions"),
  ])

  const allAccounts = accounts.data ?? []
  const allTransactions = transactions.data ?? []

  const periods = Object.fromEntries(
    PERIOD_KEYS.map((key) => [
      key,
      buildPeriodSummary({
        key,
        now,
        accounts: allAccounts,
        transactions: allTransactions,
        locale: locale === "sq" ? sq : enUS,
        unknownCategory: t("unknownCategory"),
      }),
    ])
  ) as Record<PeriodKey, PeriodSummary>

  const monthStart = startOfMonth(now).getTime()
  const monthEnd = endOfMonth(now).getTime()
  const subscriptionItems = allTransactions
    .filter((transaction) => {
      const time = new Date(transaction.transactionDate).getTime()
      return (
        transaction.transactionType ===
          TransactionCategoryTypeEnum.SUBSCRIPTION &&
        time >= monthStart &&
        time <= monthEnd
      )
    })
    .map(({ id, name, amount }) => ({ id, name, amount }))

  return {
    data: {
      periods,
      budgets: {
        totalBudget: totalBudget.data ?? 0,
        categories: budgetCategories.data ?? [],
      },
      goals: (goals.data ?? [])
        .filter((goal) => goal.status === SavingGoalStatus.ACTIVE)
        .sort(
          (a, b) =>
            progressPercent(b.savedAmount, b.targetAmount) -
            progressPercent(a.savedAmount, a.targetAmount)
        ),
      subscriptions: {
        items: subscriptionItems,
        total: subscriptionItems.reduce((acc, item) => acc + item.amount, 0),
      },
      accounts: allAccounts,
    },
  }
}
