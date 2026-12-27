"use client"

import { ArrowRightIcon, MoneyExchange01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useTranslations } from "next-intl"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Item, ItemContent, ItemGroup } from "@/components/ui/item"
import type { TransferPair } from "@/lib/analytics/summary"
import { formatCurrency } from "@/lib/format/number-format"

import { useAnalytics, useAnalyticsSummary } from "../analytics-provider"
import { SectionEmpty } from "../section-empty"

export function Transfers() {
  const summary = useAnalyticsSummary()
  const t = useTranslations("analytics.transfers")
  const { select } = useAnalytics()
  const pairs = summary.transferPairs

  function selectPair(pair: TransferPair) {
    select({
      kind: "transferPair",
      fromId: pair.fromId,
      fromName: pair.fromName,
      toId: pair.toId,
      toName: pair.toName,
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {pairs.length === 0 ? (
          <SectionEmpty
            icon={MoneyExchange01Icon}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ItemGroup className="gap-1">
            {pairs.map((pair) => (
              <Item
                key={`${pair.fromId}→${pair.toId ?? ""}`}
                asChild
                size="xs"
                className="cursor-pointer text-left hover:bg-muted"
              >
                <button type="button" onClick={() => selectPair(pair)}>
                  <ItemContent className="gap-1">
                    <div className="flex items-center gap-2">
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 font-medium">
                        <span className="truncate">{pair.fromName}</span>
                        <HugeiconsIcon
                          icon={ArrowRightIcon}
                          className="size-3.5 shrink-0 text-muted-foreground"
                        />
                        <span
                          className={
                            pair.toName
                              ? "truncate"
                              : "truncate text-muted-foreground"
                          }
                        >
                          {pair.toName ?? t("noDestination")}
                        </span>
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(pair.amount)}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {t("count", { count: pair.count })}
                    </span>
                  </ItemContent>
                </button>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
      {pairs.length === 0 ? null : (
        <CardFooter className="justify-between border-t text-sm">
          <span className="text-muted-foreground">{t("total")}</span>
          <span className="text-base font-medium tabular-nums">
            {formatCurrency(summary.totals.transfers)}
          </span>
        </CardFooter>
      )}
    </Card>
  )
}
