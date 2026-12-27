"use client"

import { ArrowRightIcon, LinkSquare01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { format } from "date-fns"
import Link from "next/link"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"

import { ColumnChart } from "@/components/charts"
import { Button } from "@/components/ui/button"
import { Item, ItemContent, ItemGroup } from "@/components/ui/item"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useCompactNumber } from "@/hooks/use-compact-number"
import { useDateLocale } from "@/hooks/use-date-locale"
import {
  describeSelection,
  flowDirection,
  selectionFilters,
  type Selection,
} from "@/lib/analytics/selection"
import type {
  AnalyticsSummary,
  AnalyticsTransaction,
} from "@/lib/analytics/summary"
import {
  formatCurrency,
  formatSignedCurrency,
} from "@/lib/format/number-format"
import { transactionsHref } from "@/lib/transaction/filters"
import { cn } from "@/lib/utils"

import { useAnalytics } from "../analytics-provider"

/** The sheet lists at most this many transactions; "View all" shows the rest. */
const SHOWN_TRANSACTIONS = 100

export function DetailSheet() {
  const { summary, selection, isSheetOpen, setSheetOpen } = useAnalytics()

  return (
    <Sheet open={isSheetOpen} onOpenChange={setSheetOpen}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {summary && selection ? (
          <SelectionDetails summary={summary} selection={selection} />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function SelectionDetails({
  summary,
  selection,
}: {
  summary: AnalyticsSummary
  selection: Selection
}) {
  const t = useTranslations("analytics.detailSheet")
  const frequency = useTranslations("recurringTransactions.frequency")
  const compact = useCompactNumber()
  const locale = useDateLocale()
  const { range, rangeLabel, days } = useAnalytics()

  const detail = describeSelection(
    selection,
    summary.transactions,
    summary.buckets
  )
  const filters = selectionFilters(selection, range, summary.buckets)
  const count = detail.transactions.length
  const net = detail.moneyIn - detail.moneyOut
  const total = detail.moneyIn + detail.moneyOut
  // Accounts and buckets have money going both ways; the rest only one.
  const isTwoWay = selection.kind === "account" || selection.kind === "bucket"
  const formatDate = (iso: string) =>
    format(new Date(iso), "d MMM yyyy", { locale })

  const title =
    selection.kind === "transferPair"
      ? `${selection.fromName} → ${selection.toName ?? t("noDestination")}`
      : selection.kind === "bucket"
        ? selection.label
        : selection.name

  const bucket =
    selection.kind === "bucket" ? summary.buckets[selection.index] : undefined
  const description = t("description", {
    kind:
      selection.kind === "bucket"
        ? t("bucket", { size: summary.bucketSize })
        : t(selection.kind),
    range: bucket
      ? summary.bucketSize === "day"
        ? formatDate(bucket.start)
        : `${formatDate(bucket.start)} – ${formatDate(bucket.end)}`
      : rangeLabel,
  })

  const stats: Array<{ label: string; value: ReactNode }> = isTwoWay
    ? [
        {
          label: selection.kind === "account" ? t("moneyIn") : t("income"),
          value: formatCurrency(detail.moneyIn),
        },
        {
          label: selection.kind === "account" ? t("moneyOut") : t("spending"),
          value: formatCurrency(detail.moneyOut),
        },
        { label: t("net"), value: <SignedAmount amount={net} /> },
        { label: t("count"), value: count },
      ]
    : [
        { label: t("total"), value: formatCurrency(total) },
        { label: t("count"), value: count },
        {
          label: t("average"),
          value: formatCurrency(count > 0 ? total / count : 0),
        },
        {
          label: t("largest"),
          value: formatCurrency(detail.largest?.amount ?? 0),
        },
      ]

  const facts = extraFacts()
  function extraFacts(): Array<{ label: string; value: string }> {
    if (selection.kind === "category") {
      const category = summary.spendingByCategory.find(
        (c) => c.id === selection.id
      )
      if (!category) return []
      return [
        {
          label: t("shareOfSpending"),
          value: `${Math.round(category.share)}%`,
        },
        {
          label: t("change", { days }),
          value:
            category.change === undefined
              ? t("noComparison")
              : `${category.change > 0 ? "+" : ""}${Math.round(category.change)}%`,
        },
      ]
    }
    if (selection.kind === "subscription") {
      const recurring = summary.subscriptions.groups.find(
        (g) => g.key === selection.key
      )?.recurring
      if (!recurring) return [{ label: t("status"), value: t("notLinked") }]
      return [
        { label: t("frequency"), value: frequency(recurring.frequency) },
        {
          label: t("status"),
          value: recurring.isActive ? t("active") : t("paused"),
        },
        ...(recurring.isActive
          ? [{ label: t("nextCharge"), value: formatDate(recurring.nextRunAt) }]
          : []),
      ]
    }
    return []
  }

  const showChart = selection.kind !== "bucket" && summary.buckets.length > 1
  const moneyIn = t("moneyIn")
  const moneyOut = t("moneyOut")
  const amount = t("amount")

  return (
    <>
      <SheetHeader className="border-b pr-14">
        <SheetTitle className="text-lg">{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
        <dl className="grid grid-cols-2 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3"
            >
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="text-base font-semibold tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        {facts.length > 0 ? (
          <dl className="flex flex-col gap-2 text-sm">
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{fact.label}</dt>
                <dd className="font-medium tabular-nums">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {showChart && count > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t("overTime")}</h3>
            <div className="-ml-6">
              <ColumnChart
                data={detail.series.map((point) =>
                  selection.kind === "account"
                    ? {
                        label: point.label,
                        [moneyIn]: point.in,
                        [moneyOut]: point.out,
                      }
                    : { label: point.label, [amount]: point.in + point.out }
                )}
                colours={
                  selection.kind === "account"
                    ? {
                        [moneyIn]: "var(--chart-2)",
                        [moneyOut]: "var(--destructive)",
                      }
                    : { [amount]: "var(--chart-1)" }
                }
                height={200}
                showYAxis
                showLegend
                formattedYAxis={compact}
                margin={{ left: 0, right: 0, top: 8, bottom: 0 }}
              />
            </div>
          </section>
        ) : null}

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("transactions")}</h3>
          {count === 0 ? (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <ItemGroup className="gap-1">
              {detail.transactions
                .slice(0, SHOWN_TRANSACTIONS)
                .map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    date={formatDate(transaction.date)}
                    direction={
                      isTwoWay ? flowDirection(transaction, selection) : null
                    }
                    noDestination={t("noDestination")}
                  />
                ))}
            </ItemGroup>
          )}
          {count > SHOWN_TRANSACTIONS ? (
            <p className="text-xs text-muted-foreground">
              {t("showingFirst", { shown: SHOWN_TRANSACTIONS, total: count })}
            </p>
          ) : null}
        </section>
      </div>

      <SheetFooter className="border-t sm:flex-row sm:justify-end">
        {selection.kind === "account" ? (
          <Button asChild variant="outline">
            <Link href="/accounts">{t("goToAccounts")}</Link>
          </Button>
        ) : selection.kind === "subscription" ? (
          <Button asChild variant="outline">
            <Link href="/recurring-transactions">{t("goToRecurring")}</Link>
          </Button>
        ) : null}
        {filters ? (
          <Button asChild>
            <Link href={transactionsHref(filters)}>
              <HugeiconsIcon icon={LinkSquare01Icon} />
              {t("viewAll")}
            </Link>
          </Button>
        ) : null}
      </SheetFooter>
    </>
  )
}

function SignedAmount({ amount }: { amount: number }) {
  return (
    <span
      className={cn(
        amount < 0
          ? "text-red-600 dark:text-red-400"
          : amount > 0 && "text-green-600 dark:text-green-400"
      )}
    >
      {amount > 0 ? "+" : ""}
      {formatSignedCurrency(amount)}
    </span>
  )
}

function TransactionRow({
  transaction,
  date,
  direction,
  noDestination,
}: {
  transaction: AnalyticsTransaction
  date: string
  /** `null` when every row goes the same way, so no sign is shown. */
  direction: "in" | "out" | null
  noDestination: string
}) {
  const isTransfer = transaction.type === "transfer"

  return (
    <Item size="xs" variant="muted">
      <ItemContent className="min-w-0 gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-medium">{transaction.name}</span>
          <span
            className={cn(
              "shrink-0 font-medium tabular-nums",
              direction === "in" && "text-green-600 dark:text-green-400"
            )}
          >
            {direction === "in" ? "+" : direction === "out" ? "−" : ""}
            {formatCurrency(transaction.amount)}
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <span className="shrink-0 tabular-nums">{date}</span>
          <span aria-hidden>·</span>
          <span className="flex min-w-0 items-center gap-1 truncate">
            <span className="truncate">{transaction.accountName}</span>
            {isTransfer ? (
              <>
                <HugeiconsIcon
                  icon={ArrowRightIcon}
                  className="size-3 shrink-0"
                />
                <span className="truncate">
                  {transaction.toAccountName ?? noDestination}
                </span>
              </>
            ) : null}
          </span>
          {isTransfer ? null : (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{transaction.categoryName}</span>
            </>
          )}
        </div>
      </ItemContent>
    </Item>
  )
}
