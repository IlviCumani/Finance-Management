"use client"

import { useTranslations } from "next-intl"
import { useState, type ReactNode } from "react"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { PERIOD_KEYS, parsePeriodKey, type PeriodKey } from "../../period"

/**
 * Holds the selected period for the whole page. Each period's cards are
 * rendered on the server inside a `TabsContent`; switching only swaps them and
 * writes `?period=` to the URL, without a request.
 */
export function PeriodTabs({
  defaultPeriod,
  children,
}: {
  defaultPeriod: PeriodKey
  children: ReactNode
}) {
  const [period, setPeriod] = useState<PeriodKey>(defaultPeriod)

  function handleChange(value: string) {
    const next = parsePeriodKey(value)
    setPeriod(next)

    const url = new URL(window.location.href)
    url.searchParams.set("period", next)
    window.history.replaceState(null, "", url)
  }

  return (
    <Tabs value={period} onValueChange={handleChange} className="gap-0">
      {children}
    </Tabs>
  )
}

export function PeriodTabsList() {
  const t = useTranslations("dashboard.period")

  return (
    <TabsList aria-label={t("label")} className="max-sm:w-full">
      {PERIOD_KEYS.map((key) => (
        <TabsTrigger key={key} value={key}>
          {t(key)}
        </TabsTrigger>
      ))}
    </TabsList>
  )
}
