import {
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  max,
  min,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  type Locale,
} from "date-fns"

import { parseDateParam, toDateParam } from "@/lib/format/date-format"

/** Both ends inclusive: `from` is the start of a day, `to` the end of one. */
export type DateRange = { from: Date; to: Date }

export type BucketSize = "day" | "week" | "month"

export type Bucket = { label: string; start: Date; end: Date }

/** Ranges of up to this many days are shown day by day. */
export const MAX_DAILY_DAYS = 31
/** Longer ranges up to this many days are shown week by week, then by month. */
export const MAX_WEEKLY_DAYS = 92

export const RANGE_PRESETS = [
  "thisMonth",
  "lastMonth",
  "last3Months",
  "thisYear",
  "last12Months",
] as const

export type RangePreset = (typeof RANGE_PRESETS)[number]

/** From the start of the current month to the end of today. */
export function defaultRange(now: Date): DateRange {
  return { from: startOfMonth(now), to: endOfDay(now) }
}

/** Snaps any two days to a range, whichever order they come in. */
export function toRange(a: Date, b: Date): DateRange {
  const [first, last] = a <= b ? [a, b] : [b, a]
  return { from: startOfDay(first), to: endOfDay(last) }
}

/**
 * The range named by `?from=` and `?to=` (`yyyy-MM-dd`). A missing or invalid
 * end falls back to the default range's end; reversed ends are swapped.
 */
export function parseAnalyticsRange(
  params: { from?: unknown; to?: unknown },
  now: Date
): DateRange {
  const fallback = defaultRange(now)
  return toRange(
    parseDateParam(params.from) ?? fallback.from,
    parseDateParam(params.to) ?? fallback.to
  )
}

export function toRangeParams(range: DateRange): { from: string; to: string } {
  return { from: toDateParam(range.from), to: toDateParam(range.to) }
}

/** How many calendar days the range covers, both ends included. */
export function rangeDays(range: DateRange): number {
  return differenceInCalendarDays(range.to, range.from) + 1
}

/** The same number of days, ending the day before the range starts. */
export function previousRange(range: DateRange): DateRange {
  return {
    from: subDays(range.from, rangeDays(range)),
    to: endOfDay(subDays(range.from, 1)),
  }
}

export function presetRange(preset: RangePreset, now: Date): DateRange {
  switch (preset) {
    case "thisMonth":
      return defaultRange(now)
    case "lastMonth": {
      const month = subMonths(now, 1)
      return { from: startOfMonth(month), to: endOfMonth(month) }
    }
    case "last3Months":
      return { from: startOfMonth(subMonths(now, 2)), to: endOfDay(now) }
    case "thisYear":
      return { from: startOfYear(now), to: endOfDay(now) }
    case "last12Months":
      return { from: startOfMonth(subMonths(now, 11)), to: endOfDay(now) }
  }
}

/** The preset that gives exactly this range, if any. */
export function matchingPreset(
  range: DateRange,
  now: Date
): RangePreset | undefined {
  return RANGE_PRESETS.find((preset) => {
    const candidate = presetRange(preset, now)
    return (
      candidate.from.getTime() === range.from.getTime() &&
      candidate.to.getTime() === range.to.getTime()
    )
  })
}

export function bucketSize(range: DateRange): BucketSize {
  const days = rangeDays(range)
  if (days <= MAX_DAILY_DAYS) return "day"
  if (days <= MAX_WEEKLY_DAYS) return "week"
  return "month"
}

/**
 * The chart points of a range: days, weeks starting on Monday, or months,
 * depending on its length. The first and last buckets are cut to the range,
 * so buckets cover it without gaps and their sums add up to its totals.
 */
export function rangeBuckets(range: DateRange, locale: Locale): Array<Bucket> {
  const interval = { start: range.from, end: range.to }
  const clamp = (start: Date, end: Date) => ({
    start: max([start, range.from]),
    end: min([end, range.to]),
  })

  switch (bucketSize(range)) {
    case "day":
      return eachDayOfInterval(interval).map((day) => ({
        label: format(day, "d MMM", { locale }),
        start: day,
        end: endOfDay(day),
      }))
    case "week":
      return eachWeekOfInterval(interval, { weekStartsOn: 1 }).map((week) => {
        const { start, end } = clamp(week, endOfWeek(week, { weekStartsOn: 1 }))
        return { label: format(start, "d MMM", { locale }), start, end }
      })
    case "month":
      return eachMonthOfInterval(interval).map((month) => {
        const { start, end } = clamp(month, endOfMonth(month))
        return { label: format(month, "LLL yyyy", { locale }), start, end }
      })
  }
}
