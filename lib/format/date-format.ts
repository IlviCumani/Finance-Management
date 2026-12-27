import { format, isValid, parse } from "date-fns"

export const formatDateForUI = (
  date: string | Date,
  formatModel: string = "dd MMM yyyy"
) => {
  if (!date) return "--"
  if (typeof date === "string") {
    date = new Date(date)
  }
  return format(new Date(date), formatModel)
}

/** A calendar day as written in URLs: `yyyy-MM-dd`, in local time. */
export const DATE_PARAM_FORMAT = "yyyy-MM-dd"

export function toDateParam(date: Date): string {
  return format(date, DATE_PARAM_FORMAT)
}

/**
 * The local midnight of a `yyyy-MM-dd` URL value, or `undefined` when the
 * value is missing, malformed or not a real day (such as `2026-02-31`).
 */
export function parseDateParam(value: unknown): Date | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined
  }
  const date = parse(value, DATE_PARAM_FORMAT, new Date())
  return isValid(date) && toDateParam(date) === value ? date : undefined
}
