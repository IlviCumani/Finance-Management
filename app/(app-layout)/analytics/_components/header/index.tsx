"use client"

import { useTranslations } from "next-intl"

import { PageHeader } from "@/app/(app-layout)/_components/page-header"
import { DateRangePicker } from "@/components/date-range-picker"
import { presetRange, RANGE_PRESETS } from "@/lib/analytics/range"

import { useAnalytics } from "../analytics-provider"

export function AnalyticsHeader() {
  const t = useTranslations("analytics")
  const { range, setRange, isPending } = useAnalytics()
  const now = new Date()

  return (
    <PageHeader title={t("page.title")} description={t("page.description")}>
      <DateRangePicker
        value={range}
        onValueChange={setRange}
        disabled={isPending}
        presets={RANGE_PRESETS.map((key) => ({
          key,
          label: t(`range.${key}`),
          range: presetRange(key, now),
        }))}
      />
    </PageHeader>
  )
}
