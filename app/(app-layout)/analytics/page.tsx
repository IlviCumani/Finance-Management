import { Alert02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { getTranslations } from "next-intl/server"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { parseAnalyticsRange, rangeDays } from "@/lib/analytics/range"

import { AccountFlows } from "./_components/account-flows"
import {
  AnalyticsContent,
  AnalyticsProvider,
} from "./_components/analytics-provider"
import { CashFlow } from "./_components/cash-flow"
import { DetailSheet } from "./_components/detail-sheet"
import { AnalyticsHeader } from "./_components/header"
import { SpendingByCategory } from "./_components/spending-by-category"
import { Subscriptions } from "./_components/subscriptions"
import { SummaryCards } from "./_components/summary-cards"
import { Transfers } from "./_components/transfers"
import { getAnalyticsData } from "./analytics-data"

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>
}) {
  const now = new Date()
  const range = parseAnalyticsRange(await searchParams, now)
  const [result, t] = await Promise.all([
    getAnalyticsData(range, now),
    getTranslations("analytics.page"),
  ])
  const summary = result.data ?? null

  return (
    <AnalyticsProvider range={range} summary={summary}>
      <AnalyticsHeader />
      <AnalyticsContent>
        {summary ? (
          <div className="flex flex-col gap-4">
            <SummaryCards totals={summary.totals} days={rangeDays(range)} />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <CashFlow />
              <SpendingByCategory />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <AccountFlows />
              <Transfers />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Subscriptions />
            </div>
          </div>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Alert02Icon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("errorTitle")}</EmptyTitle>
              <EmptyDescription>{t("errorDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </AnalyticsContent>
      <DetailSheet />
    </AnalyticsProvider>
  )
}
