"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"

import {
  ACCOUNT_IDS,
  changeFor,
  currentBalance,
  EXAMPLE_TRANSACTIONS,
  formatChange,
  formatEuros,
} from "@/components/page-status/landing-page/lib/sample-data"
import { cn } from "@/lib/utils"

export function TransactionExample() {
  const t = useTranslations("landing.accounts")
  const [selectedId, setSelectedId] = useState(EXAMPLE_TRANSACTIONS[0].id)
  const selected = EXAMPLE_TRANSACTIONS.find(({ id }) => id === selectedId)!

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-20">
      <fieldset className="min-w-0">
        <legend className="mb-4 font-medium">{t("pick")}</legend>
        <div className="flex flex-col gap-2">
          {EXAMPLE_TRANSACTIONS.map(({ id, amount }) => (
            <label
              key={id}
              className="flex min-h-16 cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-3 ring-1 ring-foreground/15 transition-colors select-none ring-inset has-checked:bg-note-green has-checked:text-note-green-ink has-checked:ring-transparent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name="example-transaction"
                value={id}
                checked={id === selectedId}
                onChange={() => setSelectedId(id)}
                className="sr-only"
              />
              <span>
                <span className="block font-medium">
                  {t(`transactions.${id}.name`)}
                </span>
                <span className="block text-sm opacity-75">
                  {t(`transactions.${id}.detail`)}
                </span>
              </span>
              <span className="text-lg font-medium tabular-nums">
                {formatEuros(amount)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <dl aria-live="polite" className="flex flex-col justify-between gap-6">
        {ACCOUNT_IDS.map((id) => {
          const before = currentBalance(id)
          const change = changeFor(selected, id)
          return (
            <div
              key={id}
              className={cn(
                "flex flex-wrap items-baseline justify-between gap-x-6 transition-colors duration-200",
                change === 0 && "text-muted-foreground"
              )}
            >
              <dt className="text-xl font-medium">{t(`names.${id}`)}</dt>
              <dd className="ml-auto flex items-baseline gap-4 text-right">
                {change !== 0 ? (
                  <span
                    className={cn(
                      "text-base font-medium tabular-nums md:text-xl",
                      change > 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {formatChange(change)}
                  </span>
                ) : null}
                <span className="text-5xl font-semibold tracking-tight tabular-nums md:text-7xl">
                  {formatEuros(before + change)}
                </span>
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
