import { describe, it, expect } from "vitest"
import { enUS } from "date-fns/locale"

import {
  bucketSize,
  matchingPreset,
  parseAnalyticsRange,
  presetRange,
  previousRange,
  rangeBuckets,
  rangeDays,
  toRange,
  toRangeParams,
} from "@/lib/analytics/range"

// All dates are local time, like date-fns, so the tests pass in any time zone.
const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h)
const endOf = (y: number, m: number, d: number) =>
  new Date(y, m - 1, d, 23, 59, 59, 999)

const now = at(2026, 3, 18, 15)

describe("parseAnalyticsRange", () => {
  it("defaults to the start of the month through the end of today", () => {
    expect(parseAnalyticsRange({}, now)).toEqual({
      from: at(2026, 3, 1),
      to: endOf(2026, 3, 18),
    })
  })

  it("reads both ends as whole days", () => {
    expect(
      parseAnalyticsRange({ from: "2026-01-10", to: "2026-02-05" }, now)
    ).toEqual({ from: at(2026, 1, 10), to: endOf(2026, 2, 5) })
  })

  it("swaps reversed ends", () => {
    expect(
      parseAnalyticsRange({ from: "2026-02-05", to: "2026-01-10" }, now)
    ).toEqual({ from: at(2026, 1, 10), to: endOf(2026, 2, 5) })
  })

  it("falls back per end for missing or invalid values", () => {
    expect(parseAnalyticsRange({ from: "2026-02-31" }, now)).toEqual({
      from: at(2026, 3, 1),
      to: endOf(2026, 3, 18),
    })
    expect(parseAnalyticsRange({ from: "2026-02-10", to: ["x"] }, now)).toEqual(
      { from: at(2026, 2, 10), to: endOf(2026, 3, 18) }
    )
  })

  it("round-trips through the URL params", () => {
    const range = toRange(at(2026, 1, 3), at(2026, 2, 4))
    expect(toRangeParams(range)).toEqual({
      from: "2026-01-03",
      to: "2026-02-04",
    })
    expect(parseAnalyticsRange(toRangeParams(range), now)).toEqual(range)
  })
})

describe("previousRange", () => {
  it("covers the same number of days just before the range", () => {
    // 1–18 March is 18 days, so the previous range is 11–28 February.
    const range = parseAnalyticsRange({}, now)
    expect(previousRange(range)).toEqual({
      from: at(2026, 2, 11),
      to: endOf(2026, 2, 28),
    })
  })

  it("counts a single day as one day", () => {
    const range = toRange(at(2026, 3, 1), at(2026, 3, 1))
    expect(rangeDays(range)).toBe(1)
    expect(previousRange(range)).toEqual({
      from: at(2026, 2, 28),
      to: endOf(2026, 2, 28),
    })
  })
})

describe("bucketSize", () => {
  const days = (count: number) => toRange(at(2026, 1, 1), at(2026, 1, count))

  it("shows up to 31 days by day", () => {
    expect(bucketSize(days(31))).toBe("day")
  })

  it("shows 32 to 92 days by week", () => {
    expect(bucketSize(days(32))).toBe("week")
    expect(bucketSize(days(92))).toBe("week")
  })

  it("shows longer ranges by month", () => {
    expect(bucketSize(days(93))).toBe("month")
  })
})

describe("rangeBuckets", () => {
  it("gives one bucket per day", () => {
    const buckets = rangeBuckets(toRange(at(2026, 3, 1), at(2026, 3, 3)), enUS)
    expect(buckets.map((b) => b.label)).toEqual(["1 Mar", "2 Mar", "3 Mar"])
    expect(buckets[2].end).toEqual(endOf(2026, 3, 3))
  })

  it("cuts the first and last week to the range", () => {
    // Sunday 1 February to Tuesday 10 March 2026: 38 days.
    const buckets = rangeBuckets(toRange(at(2026, 2, 1), at(2026, 3, 10)), enUS)
    expect(buckets[0]).toMatchObject({
      label: "1 Feb",
      start: at(2026, 2, 1),
      end: endOf(2026, 2, 1),
    })
    expect(buckets[1].start).toEqual(at(2026, 2, 2))
    expect(buckets.at(-1)).toMatchObject({
      start: at(2026, 3, 9),
      end: endOf(2026, 3, 10),
    })
  })

  it("cuts the first and last month to the range", () => {
    const buckets = rangeBuckets(
      toRange(at(2025, 11, 15), at(2026, 2, 20)),
      enUS
    )
    expect(buckets.map((b) => b.label)).toEqual([
      "Nov 2025",
      "Dec 2025",
      "Jan 2026",
      "Feb 2026",
    ])
    expect(buckets[0].start).toEqual(at(2025, 11, 15))
    expect(buckets.at(-1)?.end).toEqual(endOf(2026, 2, 20))
  })
})

describe("presets", () => {
  it("covers the expected days", () => {
    expect(presetRange("lastMonth", now)).toEqual({
      from: at(2026, 2, 1),
      to: endOf(2026, 2, 28),
    })
    expect(presetRange("last3Months", now)).toEqual({
      from: at(2026, 1, 1),
      to: endOf(2026, 3, 18),
    })
    expect(presetRange("thisYear", now).from).toEqual(at(2026, 1, 1))
    expect(presetRange("last12Months", now).from).toEqual(at(2025, 4, 1))
  })

  it("recognises a range that equals a preset", () => {
    expect(matchingPreset(parseAnalyticsRange({}, now), now)).toBe("thisMonth")
    expect(
      matchingPreset(toRange(at(2026, 3, 2), at(2026, 3, 18)), now)
    ).toBeUndefined()
  })
})
