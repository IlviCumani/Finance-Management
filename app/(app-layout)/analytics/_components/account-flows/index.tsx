"use client"

import { LandmarkIcon } from "@hugeicons/core-free-icons"
import { useTranslations } from "next-intl"

import { ColumnChart } from "@/components/charts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Item, ItemContent, ItemGroup } from "@/components/ui/item"
import { useCompactNumber } from "@/hooks/use-compact-number"
import type { AccountFlow } from "@/lib/analytics/summary"
import {
  formatCurrency,
  formatSignedCurrency,
} from "@/lib/format/number-format"
import { cn } from "@/lib/utils"

import { useAnalytics, useAnalyticsSummary } from "../analytics-provider"
import { SectionEmpty } from "../section-empty"

export function AccountFlows() {
  const summary = useAnalyticsSummary()
  const t = useTranslations("analytics.accountFlows")
  const compact = useCompactNumber()
  const { select } = useAnalytics()
  const flows = summary.accountFlows

  const keys = {
    income: t("income"),
    transfersIn: t("transfersIn"),
    spending: t("spending"),
    transfersOut: t("transfersOut"),
  }

  function selectAccount(flow: AccountFlow) {
    select({ kind: "account", id: flow.id, name: flow.name })
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        {flows.length === 0 ? (
          <SectionEmpty
            icon={LandmarkIcon}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <>
            <div className="-ml-6">
              <ColumnChart
                data={flows.map((flow) => ({
                  label: flow.name,
                  [keys.income]: flow.income,
                  [keys.transfersIn]: flow.transfersIn,
                  [keys.spending]: flow.spending,
                  [keys.transfersOut]: flow.transfersOut,
                }))}
                colours={{
                  [keys.income]: "var(--chart-2)",
                  [keys.transfersIn]: "var(--chart-1)",
                  [keys.spending]: "var(--destructive)",
                  [keys.transfersOut]: "var(--chart-4)",
                }}
                height={300}
                showYAxis
                showLegend
                formattedYAxis={compact}
                margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
                onItemClick={(index) => {
                  const flow = flows[index]
                  if (flow) selectAccount(flow)
                }}
              />
            </div>
            <ItemGroup className="grid gap-1 sm:grid-cols-2">
              {flows.map((flow) => (
                <Item
                  key={flow.id}
                  asChild
                  size="xs"
                  variant="outline"
                  className="cursor-pointer text-left hover:bg-muted"
                >
                  <button type="button" onClick={() => selectAccount(flow)}>
                    <ItemContent className="gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-medium">
                          {flow.name}
                        </span>
                        <span
                          className={cn(
                            "font-medium tabular-nums",
                            flow.net < 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-green-600 dark:text-green-400"
                          )}
                        >
                          <span className="sr-only">{t("net")} </span>
                          {flow.net > 0 ? "+" : ""}
                          {formatSignedCurrency(flow.net)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>
                          {t("moneyIn", {
                            amount: formatCurrency(
                              flow.income + flow.transfersIn
                            ),
                          })}
                        </span>
                        <span>
                          {t("moneyOut", {
                            amount: formatCurrency(
                              flow.spending + flow.transfersOut
                            ),
                          })}
                        </span>
                      </div>
                    </ItemContent>
                  </button>
                </Item>
              ))}
            </ItemGroup>
          </>
        )}
      </CardContent>
    </Card>
  )
}
