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
import { TabsContent } from "@/components/ui/tabs"

import { DashboardHeader } from "./_components/header"
import { DashboardLayout } from "./_components/layout"
import { PeriodTabs, PeriodTabsList } from "./_components/period-tabs"
import { getDashboardData } from "./dashboard-data"
import { PERIOD_KEYS, parsePeriodKey } from "./period"

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>
}) {
  const now = new Date()
  const [{ period }, result, t] = await Promise.all([
    searchParams,
    getDashboardData(now),
    getTranslations("dashboard.period"),
  ])
  const selected = parsePeriodKey(period)

  return (
    // Keyed so following a link to another period resets the tabs.
    <PeriodTabs key={selected} defaultPeriod={selected}>
      <DashboardHeader>
        {result.data ? <PeriodTabsList /> : null}
      </DashboardHeader>
      <div className="p-4">
        {result.data ? (
          PERIOD_KEYS.map((key) => (
            <TabsContent key={key} value={key}>
              <DashboardLayout period={key} data={result.data} now={now} />
            </TabsContent>
          ))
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
      </div>
    </PeriodTabs>
  )
}
