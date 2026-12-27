import { BarChartIcon, LinkSquare01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { formatCurrency } from "@/lib/format/number-format"

import type { PeriodSummary } from "../../../period-summary"
import { DashboardColumnChart, DashboardLineChart } from "../charts"

export async function CashFlow({ summary }: { summary: PeriodSummary }) {
  const t = await getTranslations("dashboard.cashFlow")
  const period = summary.key
  const income = t("income")
  const spending = t("spending")

  const isEmpty = summary.income === 0 && summary.spending === 0
  // Within one month a payday dwarfs every other day, so the month shows
  // how income and spending add up instead of one bar per day.
  const isRunning = period === "month"
  const data = (isRunning ? summary.runningTotals : summary.cashFlow).map(
    (point) => ({
      label: point.label,
      [income]: point.income,
      [spending]: point.spending,
    })
  )
  const colours = {
    [income]: "var(--chart-2)",
    [spending]: "var(--destructive)",
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description", { period })}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pl-0">
        {isEmpty ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={BarChartIcon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/transactions">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToTransactions")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : isRunning ? (
          <DashboardLineChart data={data} height={320} colours={colours} />
        ) : (
          <DashboardColumnChart data={data} height={320} colours={colours} />
        )}
      </CardContent>
      {isEmpty ? null : (
        <CardFooter className="grid gap-3 border-t text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground">
              {t("average", { period })}
            </span>
            <span className="text-base font-medium tabular-nums">
              {formatCurrency(summary.averageSpending)}
            </span>
          </div>
          {summary.peakSpending ? (
            <div className="flex flex-col gap-1 sm:items-end">
              <span className="text-muted-foreground">{t("peak")}</span>
              <span className="text-base font-medium tabular-nums">
                {t("peakValue", {
                  amount: formatCurrency(summary.peakSpending.amount),
                  label: summary.peakSpending.label,
                  period,
                })}
              </span>
            </div>
          ) : null}
        </CardFooter>
      )}
    </Card>
  )
}
