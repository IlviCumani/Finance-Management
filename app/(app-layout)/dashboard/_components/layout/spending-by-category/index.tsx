import { PieChartIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { getTranslations } from "next-intl/server"

import { PieChart } from "@/components/charts"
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { formatCurrency } from "@/lib/format/number-format"

import { topCategories, type PeriodSummary } from "../../../period-summary"

/** One colour per slice, so the list can show the same swatches. */
const SLICE_COLOURS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

export async function SpendingByCategory({
  summary,
}: {
  summary: PeriodSummary
}) {
  const t = await getTranslations("dashboard.spendingByCategory")
  const categories = topCategories(
    summary.spendingByCategory,
    SLICE_COLOURS.length,
    t("other")
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {t("description", { period: summary.key })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {categories.length === 0 ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={PieChartIcon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <PieChart
              data={categories.map((category) => ({
                label: category.name,
                value: category.amount,
              }))}
              colours={SLICE_COLOURS}
              isDonut
              height={200}
              baseOuterRadius={90}
              baseRingThickness={30}
            />
            <ul className="flex flex-col gap-3 text-sm">
              {categories.map((category, index) => (
                <li
                  key={category.id ?? `other-${index}`}
                  className="flex items-center gap-3"
                >
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: SLICE_COLOURS[index] }}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {category.name}
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(category.amount)}
                  </span>
                  <span className="w-12 text-right text-muted-foreground tabular-nums">
                    {t("share", { value: Math.round(category.share) })}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
      {categories.length === 0 ? null : (
        <CardFooter className="justify-between border-t text-sm">
          <span className="text-muted-foreground">{t("total")}</span>
          <span className="text-base font-medium tabular-nums">
            {formatCurrency(summary.spending)}
          </span>
        </CardFooter>
      )}
    </Card>
  )
}
