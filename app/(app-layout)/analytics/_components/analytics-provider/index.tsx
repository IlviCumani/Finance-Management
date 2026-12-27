"use client"

import { format } from "date-fns"
import { usePathname, useRouter } from "next/navigation"
import {
  createContext,
  use,
  useState,
  useTransition,
  type ReactNode,
} from "react"

import type { DateRangeValue } from "@/components/date-range-picker"
import { useDateLocale } from "@/hooks/use-date-locale"
import { rangeDays, toRangeParams } from "@/lib/analytics/range"
import type { Selection } from "@/lib/analytics/selection"
import type { AnalyticsSummary } from "@/lib/analytics/summary"
import { cn } from "@/lib/utils"

type AnalyticsContextValue = {
  /** `null` when the data couldn't be loaded. */
  summary: AnalyticsSummary | null
  range: DateRangeValue
  /** The range formatted for the UI, such as "1 Mar – 18 Mar 2026". */
  rangeLabel: string
  /** How many days the range (and the one it is compared with) covers. */
  days: number
  /** Loads another range; the current figures stay dimmed until it arrives. */
  setRange: (range: DateRangeValue) => void
  isPending: boolean
  /** The item whose details the sheet shows, kept while the sheet closes. */
  selection: Selection | null
  isSheetOpen: boolean
  select: (selection: Selection) => void
  setSheetOpen: (open: boolean) => void
}

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null)

export function useAnalytics(): AnalyticsContextValue {
  const context = use(AnalyticsContext)
  if (!context) {
    throw new Error("useAnalytics must be used within <AnalyticsProvider />.")
  }
  return context
}

/** The loaded figures, for sections that only render once they exist. */
export function useAnalyticsSummary(): AnalyticsSummary {
  const { summary } = useAnalytics()
  if (!summary) {
    throw new Error("useAnalyticsSummary needs the data to have loaded.")
  }
  return summary
}

/**
 * Holds what the analytics page shares between its sections: the range, the
 * loaded figures and the clicked item. The figures come from the server; a new
 * range is a navigation to `?from=&to=`.
 */
export function AnalyticsProvider({
  range,
  summary,
  children,
}: {
  range: DateRangeValue
  summary: AnalyticsSummary | null
  children: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const locale = useDateLocale()
  const [isPending, startTransition] = useTransition()
  const [selection, setSelection] = useState<Selection | null>(null)
  const [isSheetOpen, setSheetOpen] = useState(false)

  const sameYear = range.from.getFullYear() === range.to.getFullYear()
  const rangeLabel = `${format(range.from, sameYear ? "d MMM" : "d MMM yyyy", { locale })} – ${format(range.to, "d MMM yyyy", { locale })}`

  function setRange(next: DateRangeValue) {
    setSheetOpen(false)
    const params = new URLSearchParams(toRangeParams(next))
    startTransition(() => {
      router.replace(`${pathname}?${params}`, { scroll: false })
    })
  }

  function select(next: Selection) {
    setSelection(next)
    setSheetOpen(true)
  }

  return (
    <AnalyticsContext
      value={{
        summary,
        range,
        rangeLabel,
        days: rangeDays(range),
        setRange,
        isPending,
        selection,
        isSheetOpen,
        select,
        setSheetOpen,
      }}
    >
      {children}
    </AnalyticsContext>
  )
}

/** Dims its content while another range loads. */
export function AnalyticsContent({ children }: { children: ReactNode }) {
  const { isPending } = useAnalytics()
  return (
    <div
      aria-busy={isPending}
      className={cn(
        "p-4 transition-opacity",
        isPending && "pointer-events-none opacity-60"
      )}
    >
      {children}
    </div>
  )
}
