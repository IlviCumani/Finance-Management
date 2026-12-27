import type { DashboardData } from "../../dashboard-data"
import type { PeriodKey } from "../../period"
import { AccountsDistribution } from "./accounts-distribution"
import { BalanceTrend } from "./balance-trend"
import { BudgetsOverview } from "./budgets-overview"
import { CashFlow } from "./cash-flow"
import { GoalsProgress } from "./goals-progress"
import { InformationCards } from "./information-cards"
import { RecurringSubscriptions } from "./recurring-subscriptions"
import { SpendingByCategory } from "./spending-by-category"

type DashboardLayoutProps = {
  period: PeriodKey
  data: DashboardData
  now: Date
}

/**
 * The dashboard for one period. Budgets, goals, subscriptions and accounts show
 * their current state whatever the period; the other cards follow it.
 */
export function DashboardLayout({ period, data, now }: DashboardLayoutProps) {
  const summary = data.periods[period]

  return (
    <div className="flex flex-col gap-4">
      <InformationCards summary={summary} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <CashFlow summary={summary} />
        <SpendingByCategory summary={summary} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BudgetsOverview
          totalBudget={data.budgets.totalBudget}
          categories={data.budgets.categories}
        />
        <GoalsProgress goals={data.goals} now={now} />
        <RecurringSubscriptions
          items={data.subscriptions.items}
          total={data.subscriptions.total}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <BalanceTrend summary={summary} />
        <AccountsDistribution accounts={data.accounts} />
      </div>
    </div>
  )
}
