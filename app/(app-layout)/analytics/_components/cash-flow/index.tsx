"use client"

import { BarChartIcon, LinkSquare01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { ColumnChart } from "@/components/charts"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useCompactNumber } from "@/hooks/use-compact-number"
import { formatCurrency } from "@/lib/format/number-format"

import { useAnalytics, useAnalyticsSummary } from "../analytics-provider"
import { SectionEmpty } from "../section-empty"

export function CashFlow() {
  const summary = useAnalyticsSummary()
  const t = useTranslations("analytics.cashFlow")
  const compact = useCompactNumber()
  const { select } = useAnalytics()
  const size = summary.bucketSize
  const income = t("income")
  const spending = t("spending")

  const isEmpty = summary.totals.income === 0 && summary.totals.spending === 0
  const peak = summary.peakSpending

  function selectBucket(index: number) {
    const bucket = summary.buckets[index]
    if (bucket) select({ kind: "bucket", index, label: bucket.label })
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description", { size })}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pl-0">
        {isEmpty ? (
          <SectionEmpty
            icon={BarChartIcon}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            action={
              <Button asChild variant="outline">
                <Link href="/transactions">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToTransactions")}
                </Link>
              </Button>
            }
          />
        ) : (
          <ColumnChart
            data={summary.cashFlow.map((point) => ({
              label: point.label,
              [income]: point.income,
              [spending]: point.spending,
            }))}
            colours={{
              [income]: "var(--chart-2)",
              [spending]: "var(--destructive)",
            }}
            height={320}
            showYAxis
            showLegend
            formattedYAxis={compact}
            margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
            onItemClick={selectBucket}
          />
        )}
      </CardContent>
      {isEmpty ? null : (
        <CardFooter className="grid gap-3 border-t text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground">
              {t("average", { size })}
            </span>
            <span className="text-base font-medium tabular-nums">
              {formatCurrency(summary.averageSpending)}
            </span>
          </div>
          {peak ? (
            <div className="flex flex-col gap-1 sm:items-end">
              <span className="text-muted-foreground">{t("peak")}</span>
              <Button
                variant="link"
                className="h-auto p-0 text-base font-medium text-foreground tabular-nums"
                onClick={() => selectBucket(peak.index)}
              >
                {t("peakValue", {
                  amount: formatCurrency(peak.amount),
                  label: peak.label,
                  size,
                })}
              </Button>
            </div>
          ) : null}
        </CardFooter>
      )}
    </Card>
  )
}
