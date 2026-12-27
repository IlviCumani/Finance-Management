import {
  BanknoteArrowDownIcon,
  BanknoteArrowUpIcon,
  CreditCardPosIcon,
  PiggyBankIcon,
} from "@hugeicons/core-free-icons"
import { getTranslations } from "next-intl/server"

import { InformationCard } from "@/app/(app-layout)/_components/information-card"
import {
  changeTrend,
  roundedPercent,
  type Trend,
} from "@/app/(app-layout)/_components/information-card/trend"
import type { AnalyticsSummary } from "@/lib/analytics/summary"
import { formatSignedCurrency } from "@/lib/format/number-format"

type SummaryCardsProps = {
  totals: AnalyticsSummary["totals"]
  /** The range's length, which is also the length of the one compared with. */
  days: number
}

export async function SummaryCards({ totals, days }: SummaryCardsProps) {
  const t = await getTranslations("analytics.summaryCards")
  const noComparison = t("noComparison")
  const vsPrevious = (value: number) => t("vsPrevious", { value, days })

  const savingsTrend: Trend =
    totals.savingsRate === undefined
      ? { direction: "flat", tone: "neutral", label: t("noIncome") }
      : totals.net >= 0
        ? {
            direction: "up",
            tone: "good",
            label: t("savedShare", {
              value: roundedPercent(totals.savingsRate),
            }),
          }
        : {
            direction: "down",
            tone: "bad",
            label: t("overspentShare", {
              value: roundedPercent(totals.savingsRate),
            }),
          }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <InformationCard
        title={t("income")}
        value={formatSignedCurrency(totals.income)}
        trend={changeTrend(totals.incomeChange, vsPrevious, noComparison, true)}
        description={t("incomeDescription")}
        icon={BanknoteArrowUpIcon}
      />
      <InformationCard
        title={t("spending")}
        value={formatSignedCurrency(totals.spending)}
        trend={changeTrend(
          totals.spendingChange,
          vsPrevious,
          noComparison,
          false
        )}
        description={t("spendingDescription")}
        icon={BanknoteArrowDownIcon}
      />
      <InformationCard
        title={t("net")}
        value={formatSignedCurrency(totals.net)}
        trend={savingsTrend}
        description={t("netDescription")}
        icon={PiggyBankIcon}
      />
      <InformationCard
        title={t("subscriptions")}
        value={formatSignedCurrency(totals.subscriptions)}
        trend={changeTrend(
          totals.subscriptionsChange,
          vsPrevious,
          noComparison,
          false
        )}
        description={
          totals.spending > 0
            ? t("subscriptionsDescription", {
                share: Math.round(
                  (totals.subscriptions / totals.spending) * 100
                ),
              })
            : t("noSpending")
        }
        icon={CreditCardPosIcon}
      />
    </div>
  )
}
