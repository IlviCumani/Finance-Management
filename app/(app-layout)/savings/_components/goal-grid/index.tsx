"use client"

import { PiggyBankIcon, PlusSignCircleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { GridRepeat } from "@/components/ui/grid-layout"
import { SavingGoalStatus } from "@/types/saving-goal/saving-goal-types"

import { useSavingsContext } from "../../context/savings-context"
import { GoalForm } from "../goal-form"
import { GoalCard } from "./goal-card"

export function GoalGrid() {
  const t = useTranslations("savings.page")
  const { goals } = useSavingsContext()
  const [open, setOpen] = useState(false)

  const active = goals.filter((goal) => goal.status === SavingGoalStatus.ACTIVE)
  const completed = goals.filter(
    (goal) => goal.status === SavingGoalStatus.COMPLETED
  )

  return (
    <>
      {goals.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HugeiconsIcon icon={PiggyBankIcon} />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => setOpen(true)}>
              <HugeiconsIcon icon={PlusSignCircleIcon} />
              {t("addGoal")}
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <GridRepeat>
          {active.map((goal) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
          <Card
            onClick={() => setOpen(true)}
            className="min-h-56 cursor-pointer"
          >
            <CardContent className="flex h-full flex-col items-center justify-center gap-2">
              <HugeiconsIcon icon={PlusSignCircleIcon} className="size-10" />
              <CardDescription className="text-sm font-medium">
                {t("addGoalCard")}
              </CardDescription>
            </CardContent>
          </Card>
        </GridRepeat>
      )}

      {completed.length > 0 ? (
        <section className="space-y-4 pt-4">
          <h3 className="text-lg font-medium">{t("completedTitle")}</h3>
          <GridRepeat>
            {completed.map((goal) => (
              <GoalCard key={goal.id} goal={goal} />
            ))}
          </GridRepeat>
        </section>
      ) : null}

      <GoalForm open={open} onOpenChange={setOpen} />
    </>
  )
}
