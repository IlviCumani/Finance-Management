"use client"

import { useLocale } from "next-intl"

import { ColumnChart, LineChart } from "@/components/charts"
import type { ChartData } from "@/components/charts/chart-helpers"

/**
 * The dashboard's cartesian charts with a compact y-axis (12K, 1.5M). The
 * formatter is a function, so it has to be created on the client.
 */
function useCompactNumber() {
  const locale = useLocale()
  const formatter = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  return (value: string) => formatter.format(Number(value))
}

type ChartProps = {
  data: Array<ChartData>
  colours?: Array<string> | Record<string, string>
  height?: number
}

export function DashboardColumnChart({ data, colours, height }: ChartProps) {
  const compact = useCompactNumber()
  return (
    <ColumnChart
      data={data}
      colours={colours}
      height={height}
      showYAxis
      showLegend
      formattedYAxis={compact}
      margin={{ left: 0, right: 12, top: 12, bottom: 0 }}
    />
  )
}

export function DashboardLineChart({ data, colours, height }: ChartProps) {
  const compact = useCompactNumber()
  return (
    <LineChart
      data={data}
      colours={colours}
      height={height}
      showYAxis
      showLegend
      type="monotone"
      formattedYAxis={compact}
    />
  )
}
