import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { format } from "date-fns"
import { enUS, sq } from "date-fns/locale"
import Link from "next/link"
import { getLocale, getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { ColorBadge } from "@/components/ui/color-badge"
import type { TransactionFilters } from "@/lib/transaction/filters"

type ActiveFiltersProps = {
  filters: TransactionFilters
  /** The filtered account's name, when it can be found. */
  accountName?: string
  /** The filtered category's name, when it can be found. */
  categoryName?: string
}

/** The filters the transactions page was opened with, and a way to clear them. */
export async function ActiveFilters({
  filters,
  accountName,
  categoryName,
}: ActiveFiltersProps) {
  const [t, types, locale] = await Promise.all([
    getTranslations("transactions.activeFilters"),
    getTranslations("transactions.table"),
    getLocale(),
  ])
  const formatDate = (date: Date) =>
    format(date, "d MMM yyyy", { locale: locale === "sq" ? sq : enUS })

  const labels = [
    filters.from && t("from", { date: formatDate(filters.from) }),
    filters.to && t("to", { date: formatDate(filters.to) }),
    filters.account &&
      t("account", { name: accountName ?? t("unknownAccount") }),
    filters.category &&
      t("category", { name: categoryName ?? t("unknownCategory") }),
    filters.type && t("type", { type: types(filters.type) }),
    filters.name && t("name", { name: filters.name }),
  ].filter((label): label is string => Boolean(label))

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 p-2 text-sm"
    >
      <span className="px-1 text-muted-foreground">{t("label")}</span>
      {labels.map((label) => (
        <ColorBadge key={label} color="sky" className="min-w-0 font-medium">
          {label}
        </ColorBadge>
      ))}
      <Button asChild variant="ghost" size="sm" className="ml-auto">
        <Link href="/transactions">
          <HugeiconsIcon icon={Cancel01Icon} />
          {t("clear")}
        </Link>
      </Button>
    </div>
  )
}
