"use client"

import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { useSyncExternalStore } from "react"

import { Button } from "@/components/ui/button"

const THEMES = ["light", "dark", "system"] as const

const noSubscription = () => () => {}

export function ThemeButtons() {
  const t = useTranslations("theme")
  const { theme, setTheme } = useTheme()
  // The server can't know the saved theme, so mark it only after hydration.
  const isHydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )

  return (
    <div className="flex flex-wrap gap-2 pt-2">
      {THEMES.map((option) => (
        <Button
          key={option}
          variant="outline"
          size="lg"
          aria-pressed={isHydrated && theme === option}
          onClick={() => setTheme(option)}
          className="aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background dark:aria-pressed:bg-foreground"
        >
          {t(option)}
        </Button>
      ))}
    </div>
  )
}
