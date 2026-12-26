"use client"

import { useLocaleSwitch } from "@/components/page-status/landing-page/components/ui/locale-button"
import { NoteTile } from "@/components/page-status/landing-page/components/ui/money-note"

/** Each language speaks for itself, so these lines are not translated. */
const LANGUAGES = [
  { locale: "sq", name: "Shqip", tone: "rose", action: "Lexoje në shqip" },
  { locale: "en", name: "English", tone: "sky", action: "Read it in English" },
] as const

export function LanguageTiles() {
  const { locale, isPending, switchTo } = useLocaleSwitch()

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {LANGUAGES.map((language) => (
        <NoteTile
          key={language.locale}
          tone={language.tone}
          className="flex min-h-56 flex-col justify-between gap-10 rounded-3xl p-6 md:min-h-80 md:p-9"
        >
          <p
            lang={language.locale}
            className="relative text-6xl font-semibold tracking-tight md:text-8xl"
          >
            {language.name}
          </p>
          <button
            type="button"
            lang={language.locale}
            aria-pressed={locale === language.locale}
            disabled={isPending}
            onClick={() => switchTo(language.locale)}
            className="relative min-h-11 self-start rounded-full bg-note-ink px-5 text-white transition-transform duration-150 ease-out outline-none select-none focus-visible:ring-3 focus-visible:ring-note-ink/40 focus-visible:ring-offset-2 active:scale-[0.97] aria-pressed:bg-white aria-pressed:text-note-ink"
          >
            {language.action}
          </button>
        </NoteTile>
      ))}
    </div>
  )
}
