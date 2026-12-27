"use client"

import { endOfDay, format, startOfDay } from "date-fns"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import type { DateRange as DayPickerRange } from "react-day-picker"
import { enUS, sq } from "react-day-picker/locale"

import { Button } from "@/components/ui/button"
import {
  DatePicker,
  DatePickerCalendar,
  DatePickerContent,
  DatePickerTrigger,
  DatePickerValue,
} from "@/components/ui/date-picker"
import { useDateLocale } from "@/hooks/use-date-locale"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

/** A whole-day range: `from` is the start of a day, `to` the end of one. */
export type DateRangeValue = { from: Date; to: Date }

export type DateRangePreset = {
  key: string
  label: string
  range: DateRangeValue
}

type DateRangePickerProps = {
  value: DateRangeValue
  onValueChange: (value: DateRangeValue) => void
  /** Ranges offered beside the calendar; picking one applies it at once. */
  presets?: Array<DateRangePreset>
  disabled?: boolean
  className?: string
}

function isSameRange(a: DateRangeValue, b: DateRangeValue): boolean {
  return (
    a.from.getTime() === b.from.getTime() && a.to.getTime() === b.to.getTime()
  )
}

/**
 * A button showing a date range that opens a two-month calendar. Picked days
 * stay a draft until Apply, so the first click doesn't change the range.
 */
export function DateRangePicker({
  value,
  onValueChange,
  presets = [],
  disabled,
  className,
}: DateRangePickerProps) {
  const t = useTranslations("common.dateRange")
  const isSq = useLocale() === "sq"
  const dateLocale = useDateLocale()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DayPickerRange | null>(value)

  function handleOpenChange(next: boolean) {
    if (next) setDraft(value)
    setOpen(next)
  }

  function apply(range: DateRangeValue) {
    setOpen(false)
    if (!isSameRange(range, value)) onValueChange(range)
  }

  const label = [value.from, value.to]
    .map((date) => format(date, "d MMM yyyy", { locale: dateLocale }))
    .join(" – ")

  return (
    <DatePicker
      mode="range"
      value={draft}
      onValueChange={setDraft}
      open={open}
      onOpenChange={handleOpenChange}
      defaultMonth={value.from}
      disabled={disabled}
    >
      <DatePickerTrigger
        aria-label={t("label")}
        className={cn("w-fit max-sm:w-full", className)}
      >
        <DatePickerValue className="tabular-nums">{label}</DatePickerValue>
      </DatePickerTrigger>
      <DatePickerContent align="end" className="max-h-none">
        <div className="flex max-sm:flex-col">
          {presets.length > 0 ? (
            <div
              role="group"
              aria-label={t("presets")}
              className="flex gap-1 border-b p-2 max-sm:flex-wrap sm:w-40 sm:flex-col sm:border-r sm:border-b-0"
            >
              {presets.map((preset) => (
                <Button
                  key={preset.key}
                  variant={
                    isSameRange(preset.range, value) ? "secondary" : "ghost"
                  }
                  size="sm"
                  className="justify-start"
                  onClick={() => apply(preset.range)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          ) : null}
          <div className="flex flex-col">
            <DatePickerCalendar
              numberOfMonths={isMobile ? 1 : 2}
              locale={isSq ? sq : enUS}
            />
            <div className="flex justify-end gap-2 border-t p-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button
                size="sm"
                disabled={!draft?.from || !draft?.to}
                onClick={() => {
                  if (draft?.from && draft.to) {
                    apply({
                      from: startOfDay(draft.from),
                      to: endOfDay(draft.to),
                    })
                  }
                }}
              >
                {t("apply")}
              </Button>
            </div>
          </div>
        </div>
      </DatePickerContent>
    </DatePicker>
  )
}
