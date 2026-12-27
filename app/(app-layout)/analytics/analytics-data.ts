import { enUS, sq } from "date-fns/locale"
import { getLocale, getTranslations } from "next-intl/server"

import { previousRange, type DateRange } from "@/lib/analytics/range"
import {
  buildAnalyticsSummary,
  type AnalyticsSummary,
} from "@/lib/analytics/summary"
import { listRecurringTransactions } from "@/lib/supabase/queries/recurring-transaction"
import { listTransactions } from "@/lib/supabase/queries/transaction"
import type { QueryResult } from "@/lib/supabase/result"

/**
 * Loads the range and the equally long span before it, and computes every
 * figure the analytics page shows.
 */
export async function getAnalyticsData(
  range: DateRange,
  now: Date
): Promise<QueryResult<AnalyticsSummary>> {
  const previous = previousRange(range)
  const [transactions, recurring] = await Promise.all([
    listTransactions({ from: previous.from, to: range.to }),
    listRecurringTransactions(),
  ])

  const error = transactions.error ?? recurring.error
  if (error !== undefined) {
    return { error }
  }

  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("analytics.actions"),
  ])

  return {
    data: buildAnalyticsSummary({
      range,
      previous,
      now,
      transactions: transactions.data ?? [],
      recurring: recurring.data ?? [],
      locale: locale === "sq" ? sq : enUS,
      unknownCategory: t("unknownCategory"),
    }),
  }
}
