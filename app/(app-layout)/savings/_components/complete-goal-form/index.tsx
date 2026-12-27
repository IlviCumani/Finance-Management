"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useState } from "react"
import { Controller } from "react-hook-form"
import { toast } from "sonner"

import { FormSheetWrapper } from "@/app/(app-layout)/_components/form-sheet-wrapper"
import {
  DateFormField,
  InputFormField,
  SelectFormField,
} from "@/components/form-fields"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { formatCurrency } from "@/lib/format/number-format"
import {
  createCompletionSchema,
  type CompletionInput,
} from "@/lib/saving-goal/saving-goal-validation"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"

import { completeSavingGoal } from "../../actions"
import { useSavingsContext } from "../../context/savings-context"
import { useValidationMessages } from "../use-validation-messages"

type CompleteGoalFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingGoal
}

function defaultValues(goal: SavingGoal): CompletionInput {
  return {
    amount: String(goal.targetAmount),
    transactionCategoryId: "",
    transactionDate: new Date(),
  }
}

export function CompleteGoalForm({
  open,
  onOpenChange,
  goal,
}: CompleteGoalFormProps) {
  const t = useTranslations("savings.complete")
  const { expenseCategories } = useSavingsContext()
  const messages = useValidationMessages()
  const schema = useMemo(() => createCompletionSchema(messages), [messages])
  const form = useForm<CompletionInput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(goal),
  })
  const [error, setError] = useState<string | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)
  const formId = `saving-goal-complete-${goal.id}`

  const { reset } = form
  useEffect(() => {
    if (open) {
      reset(defaultValues(goal))
    }
  }, [goal, open, reset])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(undefined)
    onOpenChange(nextOpen)
  }

  async function onSubmit(values: CompletionInput) {
    setIsLoading(true)
    const formData = new FormData()
    formData.append("goalId", goal.id)
    formData.append("amount", values.amount)
    formData.append("transactionCategoryId", values.transactionCategoryId)
    formData.append("transactionDate", values.transactionDate.toISOString())

    const { error } = await completeSavingGoal(formData)
    setIsLoading(false)

    if (error) {
      setError(error)
      return
    }
    handleOpenChange(false)
    toast.success(t("success"), { position: "top-right" })
  }

  return (
    <FormSheetWrapper
      title={t("title", { title: goal.title })}
      description={t("description", {
        account: goal.account?.name ?? "",
        saved: formatCurrency(goal.savedAmount, goal.account?.currency),
      })}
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
              />
            )}
          />
          <Controller
            control={form.control}
            name="transactionCategoryId"
            render={({ field, fieldState }) => (
              <SelectFormField
                label={t("category")}
                field={field}
                fieldState={fieldState}
                addOptionUrl="/settings/transaction-categories"
                options={expenseCategories.map((category) => ({
                  label: category.name,
                  value: category.id,
                }))}
              />
            )}
          />
          <Controller
            control={form.control}
            name="transactionDate"
            render={({ field, fieldState }) => (
              <DateFormField
                label={t("date")}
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
