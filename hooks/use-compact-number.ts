import { useLocale } from "next-intl"

/**
 * Formats chart axis ticks compactly in the current locale (12K, 1.5M).
 * Formatters are functions, so charts must create them on the client.
 */
export function useCompactNumber(): (value: string) => string {
  const locale = useLocale()
  const formatter = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  })
  return (value: string) => formatter.format(Number(value))
}
