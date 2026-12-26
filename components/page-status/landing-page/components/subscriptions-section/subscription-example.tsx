"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"

import {
  formatEuros,
  SUBSCRIPTIONS,
  sumAmounts,
  type SubscriptionId,
} from "@/components/page-status/landing-page/lib/sample-data"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

export function SubscriptionExample() {
  const t = useTranslations("landing.subscriptions")
  const tFrequency = useTranslations("recurringTransactions.frequency")
  const [paused, setPaused] = useState<Array<SubscriptionId>>([])
  const total = sumAmounts(
    SUBSCRIPTIONS.filter(({ id }) => !paused.includes(id))
  )

  function toggle(id: SubscriptionId, isActive: boolean) {
    setPaused((current) =>
      isActive ? current.filter((other) => other !== id) : [...current, id]
    )
  }

  return (
    <div>
      <ul>
        {SUBSCRIPTIONS.map(({ id, amount, frequency }) => {
          const isActive = !paused.includes(id)
          return (
            <li key={id} className="flex items-center gap-5 py-4">
              <Switch
                checked={isActive}
                onCheckedChange={(checked) => toggle(id, checked)}
                aria-label={t("toggle", { name: t(`names.${id}`) })}
                className="focus-visible:ring-white/60 data-checked:border-note-marigold data-checked:bg-note-marigold data-unchecked:bg-white/25"
              />
              <div
                className={cn(
                  "flex flex-1 items-baseline justify-between gap-4 transition-opacity duration-200",
                  !isActive && "opacity-60"
                )}
              >
                <p>
                  <span className="block text-2xl font-medium tracking-tight">
                    {t(`names.${id}`)}
                  </span>
                  <span className="text-note-green-ink/75">
                    {isActive ? tFrequency(frequency) : t("paused")}
                  </span>
                </p>
                <p className="text-2xl font-medium tabular-nums">
                  {formatEuros(amount)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
      <p
        aria-live="polite"
        className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/25 pt-6"
      >
        <span className="text-lg">{t("total")}</span>
        <span className="text-5xl font-semibold tracking-tight tabular-nums md:text-6xl">
          {formatEuros(total)}
        </span>
      </p>
    </div>
  )
}
