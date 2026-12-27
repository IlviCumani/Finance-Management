"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useState } from "react"
import { Controller } from "react-hook-form"
import { toast } from "sonner"

import { FormSheetWrapper } from "@/app/(app-layout)/_components/form-sheet-wrapper"
import { InputFormField, TextareaFormField } from "@/components/form-fields"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { formatCurrency } from "@/lib/format/number-format"
import { maxReservable } from "@/lib/saving-goal/progress"
import {
  createAllocationSchema,
  type AllocationInput,
} from "@/lib/saving-goal/saving-goal-validation"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"

import { releaseSavingGoalFunds, reserveSavingGoalFunds } from "../../actions"
import { useSavingsContext } from "../../context/savings-context"
import { useValidationMessages } from "../use-validation-messages"

type AllocationFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingGoal
  /** `reserve` adds money to the goal, `release` withdraws it. */
  mode: "reserve" | "release"
}

const emptyValues: AllocationInput = { amount: "", note: "" }

export function AllocationForm({
  open,
  onOpenChange,
  goal,
  mode,
}: AllocationFormProps) {
  const t = useTranslations("savings.allocation")
  const { availableOn } = useSavingsContext()
  const messages = useValidationMessages()
  const currency = goal.account?.currency

  const max =
    mode === "reserve"
      ? goal.account
        ? maxReservable(
            availableOn(goal.account),
            goal.targetAmount - goal.savedAmount
          )
        : 0
      : goal.savedAmount
  const maxHint = t(mode === "reserve" ? "maxReserve" : "maxRelease", {
    amount: formatCurrency(max, currency),
  })

  // The server checks the same limit; this shows it before submitting.
  const schema = useMemo(
    () =>
      createAllocationSchema(messages).refine(
        (values) => Number(values.amount) <= max,
        { path: ["amount"], message: maxHint }
      ),
    [max, maxHint, messages]
  )
  const form = useForm<AllocationInput>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  })
  const [error, setError] = useState<string | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)
  const formId = `saving-goal-${mode}-${goal.id}`

  const { reset } = form
  useEffect(() => {
    if (open) {
      reset(emptyValues)
    }
  }, [open, reset])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(undefined)
    onOpenChange(nextOpen)
  }

  async function onSubmit(values: AllocationInput) {
    setIsLoading(true)
    const formData = new FormData()
    formData.append("goalId", goal.id)
    formData.append("amount", values.amount)
    formData.append("note", values.note)

    const { error } =
      mode === "reserve"
        ? await reserveSavingGoalFunds(formData)
        : await releaseSavingGoalFunds(formData)
    setIsLoading(false)

    if (error) {
      setError(error)
      return
    }
    handleOpenChange(false)
    toast.success(t(mode === "reserve" ? "reserveSuccess" : "releaseSuccess"), {
      position: "top-right",
    })
  }

  return (
    <FormSheetWrapper
      title={t(mode === "reserve" ? "reserveTitle" : "releaseTitle", {
        title: goal.title,
      })}
      description={
        mode === "reserve"
          ? t("reserveDescription", { account: goal.account?.name ?? "" })
          : t("releaseDescription")
      }
      formId={formId}
      open={open}
      onOpenChange={handleOpenChange}
      error={error}
      isLoading={isLoading}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} id={formId}>
        <FieldGroup>
          <Controller
            control={form.control}
            name="amount"
            render={({ field, fieldState }) => (
              <InputFormField
                label={t("amount")}
                field={field}
                fieldState={fieldState}
                description={maxHint}
              />
            )}
          />
          <Controller
            control={form.control}
            name="note"
            render={({ field, fieldState }) => (
              <TextareaFormField
                label={t("note")}
                field={field}
                fieldState={fieldState}
              />
            )}
          />
        </FieldGroup>
      </form>
    </FormSheetWrapper>
  )
}
