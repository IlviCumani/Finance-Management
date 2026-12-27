import type { Locale } from "date-fns"
import { enUS, sq } from "date-fns/locale"
import { useLocale } from "next-intl"

/** The date-fns locale matching the app's language. */
export function useDateLocale(): Locale {
  return useLocale() === "sq" ? sq : enUS
}
