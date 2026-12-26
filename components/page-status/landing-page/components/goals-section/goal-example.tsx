"use client"

import { useTranslations } from "next-intl"
import { useId, useState, type CSSProperties } from "react"

import {
  MoneyNote,
  type NoteSegment,
} from "@/components/page-status/landing-page/components/ui/money-note"
import {
  BIKE,
  currentBalance,
  formatEuros,
  goalExample,
  MAX_BIKE_SAVED,
  TRIP,
} from "@/components/page-status/landing-page/lib/sample-data"
import { Button } from "@/components/ui/button"

/** Low enough that dragging the slider visibly changes the note. */
const START_SAVED = 320

export function GoalExample() {
  const t = useTranslations("landing.goals")
  const sliderId = useId()
  const [saved, setSaved] = useState(START_SAVED)
  const [isPurchased, setIsPurchased] = useState(false)
  const { balance, bikeReserved, available, pace } = goalExample(
    saved,
    isPurchased
  )

  const segments: Array<NoteSegment> = [
    { id: "free", label: t("available"), amount: available, tone: "green" },
    { id: "trip", label: t("trip"), amount: TRIP.saved, tone: "marigold" },
    { id: "bike", label: t("bike"), amount: bikeReserved, tone: "sky" },
  ]

  return (
    <div className="space-y-10">
      <MoneyNote
        segments={segments}
        total={currentBalance("everyday")}
        className="h-80 md:h-52"
      />
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
        <div className="space-y-5">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={sliderId} className="text-xl font-medium">
              {t("sliderLabel")}
            </label>
            <output
              htmlFor={sliderId}
              className="text-xl font-medium whitespace-nowrap tabular-nums"
            >
              {t("savedOf", {
                saved: formatEuros(saved),
                target: formatEuros(BIKE.target),
              })}
            </output>
          </div>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={MAX_BIKE_SAVED}
            step={20}
            value={saved}
            disabled={isPurchased}
            aria-valuetext={formatEuros(saved)}
            onChange={(event) => setSaved(Number(event.target.value))}
            style={
              {
                "--fill": `${(saved / MAX_BIKE_SAVED) * 100}%`,
              } as CSSProperties
            }
            className="note-slider"
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p aria-live="polite" className="text-muted-foreground">
              {isPurchased
                ? t("purchased", { price: formatEuros(BIKE.target) })
                : pace.kind === "onTrack"
                  ? t("pace", {
                      amount: formatEuros(pace.perMonth),
                      months: pace.monthsLeft,
                    })
                  : t("ready")}
            </p>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsPurchased(!isPurchased)}
            >
              {isPurchased ? t("undo") : t("buy")}
            </Button>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-6 lg:text-right">
          <div>
            <dt className="text-muted-foreground">{t("balance")}</dt>
            <dd className="text-4xl font-semibold tracking-tight tabular-nums md:text-5xl">
              {formatEuros(balance)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("available")}</dt>
            <dd className="text-4xl font-semibold tracking-tight tabular-nums md:text-5xl">
              {formatEuros(available)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
