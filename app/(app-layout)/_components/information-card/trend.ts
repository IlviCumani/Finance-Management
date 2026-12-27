/** How a figure changed, as an `InformationCard` shows it. */
export type Trend = {
  direction: "up" | "down" | "flat"
  /** Whether the change is good news: a rise in spending is not. */
  tone: "good" | "bad" | "neutral"
  label: string
}

/** Percentages are shown without a sign; the arrow gives the direction. */
export function roundedPercent(value: number): number {
  return Math.round(Math.abs(value) * 10) / 10
}

/**
 * The trend for a change in percent. `undefined` (nothing to compare with)
 * shows `fallback` without an arrow.
 */
export function changeTrend(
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
