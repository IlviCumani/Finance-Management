"use client"

import { CreditCardPosIcon } from "@hugeicons/core-free-icons"
import { format } from "date-fns"
import Link from "next/link"
import { useTranslations } from "next-intl"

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
import { Item, ItemContent, ItemGroup } from "@/components/ui/item"
import { useDateLocale } from "@/hooks/use-date-locale"
import type { SubscriptionGroup } from "@/lib/analytics/summary"
import { formatCurrency } from "@/lib/format/number-format"

import { useAnalytics, useAnalyticsSummary } from "../analytics-provider"
import { SectionEmpty } from "../section-empty"

export function Subscriptions() {
  const summary = useAnalyticsSummary()
  const t = useTranslations("analytics.subscriptions")
  const frequency = useTranslations("recurringTransactions.frequency")
  const locale = useDateLocale()
  const { select } = useAnalytics()
  const { groups, committedMonthly, activeCount } = summary.subscriptions

  function selectGroup(group: SubscriptionGroup) {
    select({ kind: "subscription", key: group.key, name: group.name })
  }

  function details(group: SubscriptionGroup): string {
    const parts = [t("charges", { count: group.count })]
    if (group.recurring) {
      parts.push(frequency(group.recurring.frequency))
      if (group.recurring.isActive) {
        parts.push(
          t("nextCharge", {
            date: format(new Date(group.recurring.nextRunAt), "d MMM yyyy", {
              locale,
            }),
          })
        )
      }
    }
    return parts.join(" · ")
  }

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href="/recurring-transactions">{t("manage")}</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3">
            <span className="text-sm text-muted-foreground">
              {t("charged")}
            </span>
            <span className="text-xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(summary.totals.subscriptions)}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-muted/50 p-3">
            <span className="text-sm text-muted-foreground">
              {t("committedMonthly")}
            </span>
            <span className="text-xl font-semibold tracking-tight tabular-nums">
              {formatCurrency(committedMonthly)}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("committedYearly", {
                amount: formatCurrency(committedMonthly * 12),
              })}
              {" · "}
              {t("activeCount", { count: activeCount })}
            </span>
          </div>
        </div>

        {groups.length === 0 ? (
          <SectionEmpty
            icon={CreditCardPosIcon}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ItemGroup className="grid gap-1 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((group) => (
              <Item
                key={group.key}
                asChild
                size="xs"
                variant="outline"
                className="cursor-pointer text-left hover:bg-muted"
              >
                <button type="button" onClick={() => selectGroup(group)}>
                  <ItemContent className="gap-1">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {group.name}
                      </span>
                      {group.recurring === null ? (
                        <ColorBadge color="gray" className="min-w-0">
                          {t("notLinked")}
                        </ColorBadge>
                      ) : !group.recurring.isActive ? (
                        <ColorBadge color="amber" className="min-w-0">
                          {t("paused")}
                        </ColorBadge>
                      ) : null}
                      <span className="font-medium tabular-nums">
                        {formatCurrency(group.amount)}
                      </span>
                    </div>
                    <span className="truncate text-xs text-muted-foreground">
                      {details(group)}
                    </span>
                  </ItemContent>
                </button>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}
