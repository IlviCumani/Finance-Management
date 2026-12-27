"use client"

import { ColumnChart, LineChart } from "@/components/charts"
import type { ChartData } from "@/components/charts/chart-helpers"
import { useCompactNumber } from "@/hooks/use-compact-number"

/** The dashboard's cartesian charts, with a compact y-axis. */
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
