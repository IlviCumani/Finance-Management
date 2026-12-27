/** The periods the dashboard can show. Safe to import from Client Components. */
export const PERIOD_KEYS = ["month", "quarter", "year"] as const

export type PeriodKey = (typeof PERIOD_KEYS)[number]

export const DEFAULT_PERIOD: PeriodKey = "month"

/** How many calendar months each period covers, the current one included. */
export const PERIOD_MONTHS: Record<PeriodKey, number> = {
  month: 1,
  quarter: 3,
  year: 12,
}

/** The period named by a `?period=` value, or the default one. */
export function parsePeriodKey(value: unknown): PeriodKey {
  return PERIOD_KEYS.find((key) => key === value) ?? DEFAULT_PERIOD
}
