import { ChartLineIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { getTranslations } from "next-intl/server"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

import type { PeriodSummary } from "../../../period-summary"
import { DashboardLineChart } from "../charts"

export async function BalanceTrend({ summary }: { summary: PeriodSummary }) {
  const t = await getTranslations("dashboard.balanceTrend")
  const { accounts, points } = summary.balanceTrend

  const data = points.map((point) => ({
    label: point.label,
    ...Object.fromEntries(
      accounts.map((account) => [account.label, point.balances[account.id]])
    ),
  }))

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {t("description", { period: summary.key })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pl-0">
        {accounts.length === 0 ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={ChartLineIcon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <DashboardLineChart data={data} height={320} />
        )}
      </CardContent>
    </Card>
  )
}
