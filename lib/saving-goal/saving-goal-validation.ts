import { format, isValid, parseISO, startOfDay } from "date-fns"
import * as z from "zod"

import { SavingGoalStatus } from "@/types/saving-goal/saving-goal-types"

/*
 * Validation shared by the savings forms and the Server Actions. Amounts are
 * whole numbers, like transaction amounts, because completing a goal records
 * a transaction.
 */

export type SavingGoalValidationMessages = {
  titleRequired: string
  amountRequired: string
  amountWholeNumber: string
  amountMin: string
  accountRequired: string
  targetDatePast: string
  transactionCategoryRequired: string
  transactionDateRequired: string
  transactionDateFuture: string
  tooManyImages: string
}

/** The most images a goal can have. */
export const MAX_GOAL_IMAGES = 5

export type SavingGoalFormMode = "create" | "edit"

const WHOLE_NUMBER = /^\d+$/

function amountSchema(messages: SavingGoalValidationMessages) {
  return z
    .string()
    .min(1, messages.amountRequired)
    .regex(WHOLE_NUMBER, messages.amountWholeNumber)
    .refine((value) => Number(value) > 0, messages.amountMin)
}

/**
 * The goal form. In `create` mode the target date can't be in the past and a
 * starting amount may be given; editing keeps whatever date the goal has, so
 * an overdue goal can still be edited.
 */
export function createSavingGoalSchema(
  messages: SavingGoalValidationMessages,
  mode: SavingGoalFormMode
) {
  return z.object({
    title: z.string().trim().min(1, messages.titleRequired),
    description: z.string(),
    targetAmount: amountSchema(messages),
    accountId: z.string().min(1, messages.accountRequired),
    targetDate: z
      .date()
      .optional()
      .refine(
        (date) =>
          mode === "edit" ||
          !date ||
          startOfDay(date) >= startOfDay(new Date()),
        messages.targetDatePast
      ),
    initialAmount: z
      .string()
      .regex(/^\d*$/, messages.amountWholeNumber)
      .optional(),
  })
}

/**
 * The goal's images as storage paths, in display order. Whether each path is
 * the user's and was uploaded is checked against storage separately.
 */
export function createImagePathsSchema(messages: SavingGoalValidationMessages) {
  return z
    .array(z.string().min(1))
    .max(MAX_GOAL_IMAGES, messages.tooManyImages)
    .refine((paths) => new Set(paths).size === paths.length)
}

/** Adding money to a goal or withdrawing it. */
export function createAllocationSchema(messages: SavingGoalValidationMessages) {
  return z.object({
    amount: amountSchema(messages),
    note: z.string(),
  })
}

/** Marking a goal as purchased. `amount` is the price actually paid. */
export function createCompletionSchema(messages: SavingGoalValidationMessages) {
  return z.object({
    amount: amountSchema(messages),
    transactionCategoryId: z
      .string()
      .min(1, messages.transactionCategoryRequired),
    transactionDate: z
      .date({ error: messages.transactionDateRequired })
      .refine(
        (date) => startOfDay(date) <= startOfDay(new Date()),
        messages.transactionDateFuture
      ),
  })
}

export type SavingGoalInput = z.infer<ReturnType<typeof createSavingGoalSchema>>
export type AllocationInput = z.infer<ReturnType<typeof createAllocationSchema>>
export type CompletionInput = z.infer<ReturnType<typeof createCompletionSchema>>

/** A goal's target date as the form sends it and the database stores it. */
export function toDateOnly(date: Date | undefined): string {
  return date ? format(date, "yyyy-MM-dd") : ""
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

/** An invalid or missing date becomes `undefined`, which the schemas reject. */
function date(value: string, parse: (value: string) => Date) {
  if (!value) return undefined
  const parsed = parse(value)
  return isValid(parsed) ? parsed : undefined
}

export function parseSavingGoalFormData(formData: FormData) {
  return {
    title: text(formData, "title"),
    description: text(formData, "description"),
    targetAmount: text(formData, "targetAmount"),
    accountId: text(formData, "accountId"),
    targetDate: date(text(formData, "targetDate"), parseISO),
    initialAmount: text(formData, "initialAmount"),
  }
}

export function parseImagePathsFormData(formData: FormData): Array<string> {
  return formData
    .getAll("imagePaths")
    .filter((value): value is string => typeof value === "string")
}

export function parseAllocationFormData(formData: FormData) {
  return {
    amount: text(formData, "amount"),
    note: text(formData, "note"),
  }
}

export function parseCompletionFormData(formData: FormData) {
  return {
    amount: text(formData, "amount"),
    transactionCategoryId: text(formData, "transactionCategoryId"),
    transactionDate: date(
      text(formData, "transactionDate"),
      (value) => new Date(value)
    ),
  }
}

/** Runs a schema and returns its data, or the first issue's message. */
export function validate<T>(
  schema: z.ZodType<T>,
  input: unknown
): { success: true; data: T } | { success: false; error: string } {
  const parsed = schema.safeParse(input)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return { success: false, error: parsed.error.issues[0]?.message ?? "" }
}

/**
 * A broken rule about money, with the amount the message should quote: the
 * most that is allowed, or for `targetBelowSaved` the least.
 */
export type SavingRuleViolation =
  | { reason: "exceedsAvailable" | "exceedsRemaining"; amount: number }
  | { reason: "exceedsSaved"; amount: number }
  | { reason: "targetBelowSaved"; amount: number }
  | { reason: "goalFunded" | "goalNotActive" | "accountLocked" }

/**
 * Whether `amount` can be set aside: it must fit in the account's available
 * money and must not take the goal past its target.
 */
export function checkReserve({
  amount,
  available,
  remaining,
}: {
  amount: number
  available: number
  remaining: number
}): SavingRuleViolation | null {
  if (remaining <= 0) {
    return { reason: "goalFunded" }
  }
  if (amount > remaining && remaining <= available) {
    return { reason: "exceedsRemaining", amount: remaining }
  }
  if (amount > available) {
    return { reason: "exceedsAvailable", amount: Math.max(0, available) }
  }
  return null
}

/** Whether `amount` can be taken back from a goal that holds `saved`. */
export function checkRelease({
  amount,
  saved,
}: {
  amount: number
  saved: number
}): SavingRuleViolation | null {
  return amount > saved ? { reason: "exceedsSaved", amount: saved } : null
}

/**
 * Whether a goal can be edited this way: only while active, never below what
 * is already saved, and its account is fixed once money is set aside.
 */
export function checkGoalEdit(
  goal: { status: SavingGoalStatus; accountId: string; savedAmount: number },
  next: { targetAmount: number; accountId: string }
): SavingRuleViolation | null {
  if (goal.status !== SavingGoalStatus.ACTIVE) {
    return { reason: "goalNotActive" }
  }
  if (next.accountId !== goal.accountId && goal.savedAmount > 0) {
    return { reason: "accountLocked" }
  }
  if (next.targetAmount < goal.savedAmount) {
    return { reason: "targetBelowSaved", amount: goal.savedAmount }
  }
  return null
}
