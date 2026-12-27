"use client"

import { TransactionHistoryIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useTranslations } from "next-intl"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { formatDateForUI } from "@/lib/format/date-format"
import { formatCurrency } from "@/lib/format/number-format"
import { cn } from "@/lib/utils"
import {
  AllocationType,
  type SavingGoal,
} from "@/types/saving-goal/saving-goal-types"

type GoalHistoryProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingGoal
}

/** Every reservation and withdrawal of a goal, newest first. */
export function GoalHistory({ open, onOpenChange, goal }: GoalHistoryProps) {
  const t = useTranslations("savings.history")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("title", { title: goal.title })}</SheetTitle>
          <SheetDescription>{t("description")}</SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto px-4 pb-4">
          {goal.allocations.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <HugeiconsIcon icon={TransactionHistoryIcon} />
                </EmptyMedia>
                <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
                <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ul className="divide-y">
              {goal.allocations.map((allocation) => {
                const isReserve = allocation.type === AllocationType.RESERVE
                return (
                  <li
                    key={allocation.id}
                    className="flex items-start justify-between gap-4 py-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium">
                        {t(isReserve ? "reserve" : "release")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateForUI(allocation.createdAt)}
                      </p>
                      {allocation.note ? (
                        <p className="text-sm break-words text-muted-foreground">
                          {allocation.note}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-medium tabular-nums",
                        isReserve
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground"
                      )}
                    >
                      {isReserve ? "+" : "−"}
                      {formatCurrency(
                        allocation.amount,
                        goal.account?.currency
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
