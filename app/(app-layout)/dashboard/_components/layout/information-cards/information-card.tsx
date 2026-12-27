"use client"

import { ArrowDown, ArrowUp, MinusSignIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"

import {
  Stat,
  StatDescription,
  StatIndicator,
  StatLabel,
  StatSeparator,
  StatTrend,
  StatValue,
} from "@/components/ui/stat"

export type Trend = {
  direction: "up" | "down" | "flat"
  /** Whether the change is good news: a rise in spending is not. */
  tone: "good" | "bad" | "neutral"
  label: string
}

type InformationCardProps = {
  title: string
  value: string
  trend: Trend
  description: string
  icon: IconSvgElement
}

const TONE = {
  good: { indicator: "success", trend: "up" },
  bad: { indicator: "error", trend: "down" },
  neutral: { indicator: "info", trend: "neutral" },
} as const

const ARROW = { up: ArrowUp, down: ArrowDown, flat: MinusSignIcon } as const

export function InformationCard({
  title,
  value,
  trend,
  description,
  icon,
}: InformationCardProps) {
  const tone = TONE[trend.tone]

  return (
    <Stat>
      <StatLabel className="mb-2">{title}</StatLabel>
      <StatValue className="tabular-nums">{value}</StatValue>
      <StatIndicator variant="icon" color={tone.indicator}>
        <HugeiconsIcon icon={icon} className="size-4" />
      </StatIndicator>
      <StatSeparator />
      <StatTrend trend={tone.trend}>
        {trend.tone === "neutral" ? null : (
          <HugeiconsIcon icon={ARROW[trend.direction]} className="size-4" />
        )}
        {trend.label}
      </StatTrend>
      <StatDescription>{description}</StatDescription>
    </Stat>
  )
}
