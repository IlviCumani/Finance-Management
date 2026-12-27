"use client"

import { ArrowDown, ArrowUp, PieChartIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useTranslations } from "next-intl"

import { PieChart } from "@/components/charts"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Item, ItemContent, ItemGroup } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { CategoryBreakdown } from "@/lib/analytics/summary"
import { formatCurrency } from "@/lib/format/number-format"
import { cn } from "@/lib/utils"

import { useAnalytics, useAnalyticsSummary } from "../analytics-provider"
import { SectionEmpty } from "../section-empty"

/** One colour per slice; the list repeats them so the two read together. */
const SLICE_COLOURS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

export function SpendingByCategory() {
  const summary = useAnalyticsSummary()
  const t = useTranslations("analytics.spendingByCategory")
  const { select, days } = useAnalytics()
  const categories = summary.spendingByCategory

  // The largest categories get their own slice; the rest share the last one.
  const hasOther = categories.length > SLICE_COLOURS.length
  const sliced = hasOther
    ? categories.slice(0, SLICE_COLOURS.length - 1)
    : categories
  const slices = [
    ...sliced.map((category) => ({
      label: category.name,
      value: category.amount,
    })),
    ...(hasOther
      ? [
          {
            label: t("other"),
            value: categories
              .slice(sliced.length)
              .reduce((acc, category) => acc + category.amount, 0),
          },
        ]
      : []),
  ]

  function selectCategory(category: CategoryBreakdown) {
    select({ kind: "category", id: category.id, name: category.name })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {categories.length === 0 ? (
          <SectionEmpty
            icon={PieChartIcon}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <>
            <PieChart
              data={slices}
              colours={SLICE_COLOURS}
              isDonut
              height={200}
              baseOuterRadius={90}
              baseRingThickness={30}
              onItemClick={(index) => {
                const category = sliced[index]
                if (category) selectCategory(category)
              }}
            />
            <ScrollArea className="[&>[data-slot=scroll-area-viewport]]:max-h-96">
              <ItemGroup className="gap-1 pr-3">
                {categories.map((category, index) => (
                  <Item
                    key={category.id ?? "unknown"}
                    asChild
                    size="xs"
                    className="cursor-pointer text-left hover:bg-muted"
                  >
                    <button
                      type="button"
                      onClick={() => selectCategory(category)}
                    >
                      <ItemContent className="gap-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className="size-2.5 shrink-0 rounded-[3px]"
                            style={{
                              backgroundColor:
                                SLICE_COLOURS[
                                  Math.min(index, SLICE_COLOURS.length - 1)
                                ],
                            }}
                          />
                          <span className="min-w-0 flex-1 truncate font-medium">
                            {category.name}
                          </span>
                          <span className="font-medium tabular-nums">
                            {formatCurrency(category.amount)}
                          </span>
                        </div>
                        <Progress value={category.share} className="h-1.5" />
                        <div className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                          <span>
                            {t("share", { value: Math.round(category.share) })}
                            {" · "}
                            {t("count", { count: category.count })}
                          </span>
                          <CategoryChange
                            change={category.change}
                            days={days}
                          />
                        </div>
                      </ItemContent>
                    </button>
                  </Item>
                ))}
              </ItemGroup>
            </ScrollArea>
          </>
        )}
      </CardContent>
      {categories.length === 0 ? null : (
        <CardFooter className="justify-between border-t text-sm">
          <span className="text-muted-foreground">{t("total")}</span>
          <span className="text-base font-medium tabular-nums">
            {formatCurrency(summary.totals.spending)}
          </span>
        </CardFooter>
      )}
    </Card>
  )
}

/** More spending than before is shown in red, less in green. */
function CategoryChange({
  change,
  days,
}: {
  change: number | undefined
  days: number
}) {
  const t = useTranslations("analytics.spendingByCategory")

  if (change === undefined) {
    const description = t("newDescription", { days })
    return (
      <span title={description}>
        <span aria-hidden>{t("new")}</span>
        <span className="sr-only">{description}</span>
      </span>
    )
  }

  const value = Math.round(Math.abs(change))
  if (value === 0) {
    return <span>{t("share", { value: 0 })}</span>
  }

  const isUp = change > 0
  const description = isUp
    ? t("changeUp", { value, days })
    : t("changeDown", { value, days })
  return (
    <span
      title={description}
      className={cn(
        "inline-flex items-center gap-0.5",
        isUp
          ? "text-red-600 dark:text-red-400"
          : "text-green-600 dark:text-green-400"
      )}
    >
      <HugeiconsIcon icon={isUp ? ArrowUp : ArrowDown} className="size-3" />
      <span aria-hidden>{t("share", { value })}</span>
      <span className="sr-only">{description}</span>
    </span>
  )
}
