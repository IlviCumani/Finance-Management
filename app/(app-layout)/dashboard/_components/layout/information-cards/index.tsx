import {
  BanknoteArrowDownIcon,
  BanknoteArrowUpIcon,
  BitcoinBagIcon,
  PiggyBankIcon,
} from "@hugeicons/core-free-icons"
import { getTranslations } from "next-intl/server"

import { formatSignedCurrency } from "@/lib/format/number-format"

import type { PeriodSummary } from "../../../period-summary"
import { InformationCard, type Trend } from "./information-card"

/** Percentages are shown without a sign; the arrow gives the direction. */
function roundedPercent(value: number): number {
  return Math.round(Math.abs(value) * 10) / 10
}

function changeTrend(
  change: number | undefined,
  label: (value: number) => string,
  fallback: string,
  upIsGood: boolean
): Trend {
  if (change === undefined) {
    return { direction: "flat", tone: "neutral", label: fallback }
  }
  const direction = change > 0 ? "up" : change < 0 ? "down" : "flat"
  const tone =
    direction === "flat"
      ? "neutral"
      : (direction === "up") === upIsGood
        ? "good"
        : "bad"
  return { direction, tone, label: label(roundedPercent(change)) }
}

export async function InformationCards({
  summary,
}: {
  summary: PeriodSummary
}) {
  const t = await getTranslations("dashboard.informationCards")
  const period = summary.key
  const noComparison = t("noComparison")
  const vsPrevious = (value: number) => t("vsPrevious", { value, period })

  const savingsTrend: Trend =
    summary.savingsRate === undefined
      ? { direction: "flat", tone: "neutral", label: t("noIncome") }
      : summary.net >= 0
        ? {
            direction: "up",
            tone: "good",
            label: t("savedShare", {
              value: roundedPercent(summary.savingsRate),
            }),
          }
        : {
            direction: "down",
            tone: "bad",
            label: t("overspentShare", {
              value: roundedPercent(summary.savingsRate),
            }),
          }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <InformationCard
        title={t("totalBalance")}
        value={formatSignedCurrency(summary.balance)}
        trend={changeTrend(
          summary.balanceChange,
          (value) => t("sinceStart", { value, date: summary.startLabel }),
          noComparison,
          true
        )}
        description={t("totalBalanceDescription")}
        icon={BitcoinBagIcon}
      />
      <InformationCard
        title={t("income")}
        value={formatSignedCurrency(summary.income)}
        trend={changeTrend(
          summary.incomeChange,
          vsPrevious,
          noComparison,
          true
        )}
        description={t("incomeDescription", { period })}
        icon={BanknoteArrowUpIcon}
      />
      <InformationCard
        title={t("spending")}
        value={formatSignedCurrency(summary.spending)}
        trend={changeTrend(
          summary.spendingChange,
          vsPrevious,
          noComparison,
          false
        )}
        description={t("spendingDescription", { period })}
        icon={BanknoteArrowDownIcon}
      />
      <InformationCard
        title={t("net")}
        value={formatSignedCurrency(summary.net)}
        trend={savingsTrend}
        description={t("netDescription")}
        icon={PiggyBankIcon}
      />
    </div>
  )
}
