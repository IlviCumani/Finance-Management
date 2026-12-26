"use client"

import { useTranslations } from "next-intl"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { formatCurrency } from "@/lib/format/number-format"
import { progressPercent } from "@/lib/saving-goal/progress"
import { SavingGoalStatus } from "@/types/saving-goal/saving-goal-types"

import { useSavingsContext } from "../../context/savings-context"

/** Totals across the active goals. Hidden until the user has a goal. */
export function SavingsSummary() {
  const t = useTranslations("savings.summary")
  const { goals } = useSavingsContext()

  if (goals.length === 0) {
    return null
  }

  const active = goals.filter((goal) => goal.status === SavingGoalStatus.ACTIVE)
  const purchased = goals.length - active.length
  const saved = active.reduce((sum, goal) => sum + goal.savedAmount, 0)
  const target = active.reduce((sum, goal) => sum + goal.targetAmount, 0)
  // Amounts aren't converted; name the currency only when every goal shares it.
  const currencies = new Set(active.map((goal) => goal.account?.currency))
  const currency =
    currencies.size === 1 ? ([...currencies][0] ?? undefined) : undefined

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {t("ofTarget", {
            amount: formatCurrency(target, currency),
            count: active.length,
          })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-3xl font-semibold tracking-tight tabular-nums">
          {formatCurrency(saved, currency)}
        </p>
        <Progress value={progressPercent(saved, target)} className="h-2" />
        <div className="flex justify-between gap-2 text-sm text-muted-foreground max-sm:flex-col">
          <span>
            {t("stillNeeded", {
              amount: formatCurrency(Math.max(0, target - saved), currency),
            })}
          </span>
          <span>{t("purchased", { count: purchased })}</span>
        </div>
      </CardContent>
    </Card>
  )
}
