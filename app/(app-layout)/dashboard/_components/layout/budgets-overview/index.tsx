import {
  InformationCircleIcon,
  LinkSquare01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ColorBadge } from "@/components/ui/color-badge"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import {
  BUDGET_PROGRESS_CLASS,
  budgetUtilization,
  type BudgetUtilization,
} from "@/lib/budget/utilization"
import { formatCurrency } from "@/lib/format/number-format"
import { cn } from "@/lib/utils"
import type { BudgetCategory } from "@/types/budget/budget-types"

const SHOWN_CATEGORIES = 5

type BudgetsOverviewProps = {
  totalBudget: number
  categories: Array<BudgetCategory>
}

export async function BudgetsOverview({
  totalBudget,
  categories,
}: BudgetsOverviewProps) {
  const t = await getTranslations("dashboard.budgetsOverview")

  if (totalBudget === 0 && categories.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Wallet01Icon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/budgets">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToBudgets")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  // The same total as the budgets page: spend across the budget categories.
  const totalSpent = categories.reduce((acc, c) => acc + c.amount, 0)
  const total = budgetUtilization(totalSpent, totalBudget)
  const ranked = categories
    .map((category) => ({
      category,
      utilization: budgetUtilization(category.amount, category.budgetLimit),
    }))
    .sort((a, b) => b.utilization.percent - a.utilization.percent)
  const hidden = ranked.length - SHOWN_CATEGORIES

  const remainingText = (utilization: BudgetUtilization) =>
    utilization.status === "over"
      ? t("over", { amount: formatCurrency(utilization.remaining) })
      : t("left", { amount: formatCurrency(utilization.remaining) })

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href="/budgets">{t("manage")}</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-3">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-muted-foreground">{t("totalBudget")}</span>
            {totalBudget > 0 ? (
              <span className="text-muted-foreground tabular-nums">
                {t("percent", { value: Math.round(total.percent) })}
              </span>
            ) : null}
          </div>
          {totalBudget > 0 ? (
            <>
              <p className="text-xl font-semibold tracking-tight tabular-nums">
                {t("spentOf", {
                  spent: formatCurrency(totalSpent),
                  limit: formatCurrency(totalBudget),
                })}
              </p>
              <Progress
                value={Math.min(100, total.percent)}
                className={cn("h-2", BUDGET_PROGRESS_CLASS[total.status])}
              />
              <span className="text-sm text-muted-foreground tabular-nums">
                {remainingText(total)}
              </span>
            </>
          ) : (
            <p className="text-sm">{t("noTotalBudget")}</p>
          )}
        </div>

        <ul className="flex flex-col gap-4">
          {ranked
            .slice(0, SHOWN_CATEGORIES)
            .map(({ category, utilization }) => (
              <li key={category.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {category.name}
                  </span>
                  {utilization.status === "near" ? (
                    <ColorBadge color="amber">{t("nearLimit")}</ColorBadge>
                  ) : utilization.status === "over" ? (
                    <ColorBadge color="red">{t("overLimit")}</ColorBadge>
                  ) : null}
                </div>
                <Progress
                  value={Math.min(100, utilization.percent)}
                  className={cn(
                    "h-1.5",
                    BUDGET_PROGRESS_CLASS[utilization.status]
                  )}
                />
                <div className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                  <span>
                    {t("spentOf", {
                      spent: formatCurrency(category.amount),
                      limit: formatCurrency(category.budgetLimit),
                    })}
                  </span>
                  <span>{remainingText(utilization)}</span>
                </div>
              </li>
            ))}
        </ul>
        {hidden > 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("more", { count: hidden })}
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="gap-2 border-t text-xs text-muted-foreground">
        <HugeiconsIcon icon={InformationCircleIcon} className="size-3.5" />
        {t("note")}
      </CardFooter>
    </Card>
  )
}
