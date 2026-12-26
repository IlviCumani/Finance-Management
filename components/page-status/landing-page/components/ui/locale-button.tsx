"use client"

import { useLocale } from "next-intl"
import { useTransition } from "react"

import { setLocaleCookie } from "@/app/(app-layout)/_components/app-header/locale"
import { writeStoredLocale } from "@/i18n/locale-storage"
import type { Locale } from "@/i18n/config"

/** Switches the whole page, and the app after it, to another language. */
export function useLocaleSwitch() {
  const locale = useLocale() as Locale
  const [isPending, startTransition] = useTransition()

  function switchTo(next: Locale) {
    if (next === locale) return
    writeStoredLocale(next)
    startTransition(async () => {
      await setLocaleCookie(next)
    })
  }

  return { locale, isPending, switchTo }
}

/** Offers the other language, named in that language. */
export function LocaleButton({ className }: { className?: string }) {
  const { locale, isPending, switchTo } = useLocaleSwitch()
  const other: Locale = locale === "en" ? "sq" : "en"

  return (
    <button
      type="button"
      lang={other}
      disabled={isPending}
      onClick={() => switchTo(other)}
      className={className}
    >
      {other === "sq" ? "Shqip" : "English"}
    </button>
  )
}
