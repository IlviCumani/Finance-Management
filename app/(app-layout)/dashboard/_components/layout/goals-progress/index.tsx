import { LinkSquare01Icon, Target02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { parseISO } from "date-fns"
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import { formatDateForUI } from "@/lib/format/date-format"
import { formatCurrency } from "@/lib/format/number-format"
import { monthlyPace, progressPercent } from "@/lib/saving-goal/progress"
import { cn } from "@/lib/utils"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"

const SHOWN_GOALS = 4

/** Active goals, closest to their target first (sorted by the caller). */
export async function GoalsProgress({
  goals,
  now,
}: {
  goals: Array<SavingGoal>
  now: Date
}) {
  const t = await getTranslations("dashboard.goalsProgress")
  const tCard = await getTranslations("savings.card")

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        {goals.length > 0 ? (
          <CardAction>
            <Button asChild variant="ghost" size="sm">
              <Link href="/savings">{t("viewAll")}</Link>
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {goals.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Target02Icon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/savings">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToSavings")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-5">
            {goals.slice(0, SHOWN_GOALS).map((goal) => {
              const money = (amount: number) =>
                formatCurrency(amount, goal.account?.currency)
              const remaining = goal.targetAmount - goal.savedAmount
              const percent = progressPercent(
                goal.savedAmount,
                goal.targetAmount
              )
              const pace = monthlyPace(remaining, goal.targetDate, now)
              const date = goal.targetDate
                ? formatDateForUI(parseISO(goal.targetDate))
                : ""

              return (
                <li key={goal.id} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate font-medium">
                      {goal.title}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {t("percent", { value: Math.round(percent) })}
                    </span>
                  </div>
                  <Progress
                    value={percent}
                    className={cn(
                      "h-1.5",
                      pace.kind === "funded" && "[&>div]:bg-emerald-500"
                    )}
                  />
                  <div className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground tabular-nums">
                    <span>
                      {money(goal.savedAmount)}{" "}
                      {tCard("savedOf", { amount: money(goal.targetAmount) })}
                    </span>
                    <span
                      className={cn(
                        pace.kind === "funded" &&
                          "font-medium text-emerald-600 dark:text-emerald-400",
                        pace.kind === "overdue" &&
                          "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {pace.kind === "funded"
                        ? tCard("readyToBuy")
                        : pace.kind === "overdue"
                          ? tCard("paceOverdue", { date })
                          : pace.kind === "noDeadline"
                            ? tCard("toGo", { amount: money(remaining) })
                            : tCard("pace", {
                                amount: money(pace.perMonth),
                                date,
                              })}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
      {goals.length > 0 ? (
        <CardFooter className="border-t text-xs text-muted-foreground">
          {t("activeCount", { count: goals.length })}
        </CardFooter>
      ) : null}
    </Card>
  )
}
