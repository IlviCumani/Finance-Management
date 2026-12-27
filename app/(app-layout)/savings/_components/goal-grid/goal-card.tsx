"use client"

import {
  Alert02Icon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Edit02Icon,
  ImageNotFound01Icon,
  MinusSignIcon,
  MoreHorizontalIcon,
  PlusSignIcon,
  TransactionHistoryIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { parseISO } from "date-fns"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ColorBadge } from "@/components/ui/color-badge"
import { confirm } from "@/components/ui/confirmer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatDateForUI } from "@/lib/format/date-format"
import { formatCurrency } from "@/lib/format/number-format"
import {
  maxReservable,
  monthlyPace,
  progressPercent,
  type Pace,
} from "@/lib/saving-goal/progress"
import { cn } from "@/lib/utils"
import {
  SavingGoalStatus,
  type SavingGoal,
} from "@/types/saving-goal/saving-goal-types"

import { deleteSavingGoal } from "../../actions"
import { useSavingsContext } from "../../context/savings-context"
import { AllocationForm } from "../allocation-form"
import { CompleteGoalForm } from "../complete-goal-form"
import { GoalForm } from "../goal-form"
import { GoalGallery } from "../goal-gallery"
import { GoalHistory } from "../goal-history"

type OpenSheet =
  "edit" | "reserve" | "release" | "complete" | "history" | "gallery" | null

export function GoalCard({ goal }: { goal: SavingGoal }) {
  const t = useTranslations("savings.card")
  const { availableOn } = useSavingsContext()
  const [sheet, setSheet] = useState<OpenSheet>(null)
  // Closing a sheet by clicking outside it would otherwise land on the card
  // and open the edit form again.
  const skipOpenRef = useRef(false)

  const isActive = goal.status === SavingGoalStatus.ACTIVE
  const cover = goal.images[0]
  const currency = goal.account?.currency
  const remaining = goal.targetAmount - goal.savedAmount
  const percent = progressPercent(goal.savedAmount, goal.targetAmount)
  const pace = monthlyPace(remaining, goal.targetDate, new Date())
  const canReserve =
    goal.account !== null &&
    maxReservable(availableOn(goal.account), remaining) > 0
  const money = (amount: number) => formatCurrency(amount, currency)

  function handleSheetChange(open: boolean) {
    if (!open) {
      skipOpenRef.current = true
      window.setTimeout(() => {
        skipOpenRef.current = false
      }, 0)
      setSheet(null)
    }
  }

  function handleCardClick() {
    if (skipOpenRef.current || !isActive) return
    setSheet("edit")
  }

  async function handleDelete() {
    const confirmed = await confirm({
      title: t("deleteTitle"),
      description: isActive
        ? t("deleteDescription", {
            amount: money(goal.savedAmount),
            title: goal.title,
          })
        : t("deleteCompletedDescription", { title: goal.title }),
      cancelText: t("cancel"),
      actionText: t("delete"),
      ActionProps: { variant: "destructive" },
    })
    if (!confirmed) return

    const { error } = await deleteSavingGoal(goal.id)
    if (error) {
      toast.error(error, { position: "top-right" })
    } else {
      toast.success(t("deleteSuccess"), { position: "top-right" })
    }
  }

  return (
    <>
      <Card
        onClick={handleCardClick}
        className={cn("h-full", isActive && "cursor-pointer", cover && "pt-0")}
      >
        {cover ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              setSheet("gallery")
            }}
            aria-label={t("openGallery", { title: goal.title })}
            className="relative aspect-[16/9] w-full overflow-hidden bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            {cover.url ? (
              <Image
                src={cover.url}
                alt=""
                fill
                unoptimized
                sizes="(min-width: 640px) 24rem, 100vw"
                className="object-cover"
              />
            ) : (
              <span className="flex size-full items-center justify-center text-muted-foreground">
                <HugeiconsIcon icon={ImageNotFound01Icon} />
              </span>
            )}
            {goal.images.length > 1 ? (
              <span className="absolute right-3 bottom-3 rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium backdrop-blur">
                {t("imageCount", { count: goal.images.length })}
              </span>
            ) : null}
          </button>
        ) : null}
        <CardHeader>
          <CardTitle className="truncate">{goal.title}</CardTitle>
          <CardDescription className="line-clamp-2">
            {[goal.account?.name, goal.description].filter(Boolean).join(" · ")}
          </CardDescription>
          <CardAction onClick={(event) => event.stopPropagation()}>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("actions", { title: goal.title })}
                >
                  <HugeiconsIcon icon={MoreHorizontalIcon} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto">
                {isActive ? (
                  <>
                    <DropdownMenuItem
                      disabled={!canReserve}
                      onSelect={() => setSheet("reserve")}
                    >
                      <HugeiconsIcon icon={PlusSignIcon} />
                      {t("addMoney")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={goal.savedAmount <= 0}
                      onSelect={() => setSheet("release")}
                    >
                      <HugeiconsIcon icon={MinusSignIcon} />
                      {t("withdraw")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setSheet("complete")}>
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} />
                      {t("markPurchased")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setSheet("edit")}>
                      <HugeiconsIcon icon={Edit02Icon} />
                      {t("edit")}
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuItem onSelect={() => setSheet("history")}>
                  <HugeiconsIcon icon={TransactionHistoryIcon} />
                  {t("history")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={handleDelete}>
                  <HugeiconsIcon icon={Delete02Icon} />
                  {t("delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        </CardHeader>

        <CardContent className="mt-auto space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="space-x-1">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {money(goal.savedAmount)}
              </span>
              <span className="text-sm text-muted-foreground">
                {t("savedOf", { amount: money(goal.targetAmount) })}
              </span>
            </p>
            <span className="text-sm text-muted-foreground tabular-nums">
              {Math.round(percent)}%
            </span>
          </div>
          <Progress
            value={percent}
            className={cn(
              "h-2",
              isActive && pace.kind === "funded" && "[&>div]:bg-emerald-500"
            )}
          />
          <div className="flex min-h-6 items-center justify-between gap-2">
            <StatusLine goal={goal} pace={pace} remaining={remaining} />
            {goal.isUnderfunded ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <ColorBadge color="red" className="min-w-0 shrink-0">
                    <HugeiconsIcon icon={Alert02Icon} />
                    {t("underfunded")}
                  </ColorBadge>
                </TooltipTrigger>
                <TooltipContent>
                  {t("underfundedHint", { account: goal.account?.name ?? "" })}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {isActive ? (
        <>
          <GoalForm
            open={sheet === "edit"}
            onOpenChange={handleSheetChange}
            goal={goal}
          />
          <AllocationForm
            open={sheet === "reserve" || sheet === "release"}
            onOpenChange={handleSheetChange}
            goal={goal}
            mode={sheet === "release" ? "release" : "reserve"}
          />
          <CompleteGoalForm
            open={sheet === "complete"}
            onOpenChange={handleSheetChange}
            goal={goal}
          />
        </>
      ) : null}
      <GoalHistory
        open={sheet === "history"}
        onOpenChange={handleSheetChange}
        goal={goal}
      />
      {cover ? (
        <GoalGallery
          open={sheet === "gallery"}
          onOpenChange={handleSheetChange}
          goal={goal}
        />
      ) : null}
    </>
  )
}

function StatusLine({
  goal,
  pace,
  remaining,
}: {
  goal: SavingGoal
  pace: Pace
  remaining: number
}) {
  const t = useTranslations("savings.card")
  const money = (amount: number) =>
    formatCurrency(amount, goal.account?.currency)
  const targetDate = goal.targetDate
    ? formatDateForUI(parseISO(goal.targetDate))
    : ""

  if (goal.status === SavingGoalStatus.COMPLETED) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("purchasedOn", {
          date: goal.completedAt ? formatDateForUI(goal.completedAt) : "--",
        })}
      </p>
    )
  }

  switch (pace.kind) {
    case "funded":
      return (
        <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
          {t("readyToBuy")}
        </p>
      )
    case "overdue":
      return (
        <p className="text-sm text-amber-600 dark:text-amber-400">
          {t("paceOverdue", { date: targetDate })}
        </p>
      )
    case "noDeadline":
      return (
        <p className="text-sm text-muted-foreground">
          {t("toGo", { amount: money(remaining) })}
        </p>
      )
    case "onTrack":
      return (
        <p className="text-sm text-muted-foreground">
          {t("pace", { amount: money(pace.perMonth), date: targetDate })}
        </p>
      )
  }
}
