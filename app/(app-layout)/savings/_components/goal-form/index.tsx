"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { parseISO } from "date-fns"
import { useTranslations } from "next-intl"
import { useEffect, useMemo, useState } from "react"
import { Controller } from "react-hook-form"
import { toast } from "sonner"

import { FormSheetWrapper } from "@/app/(app-layout)/_components/form-sheet-wrapper"
import {
  DateFormField,
  InputFormField,
  SelectFormField,
  TextareaFormField,
} from "@/components/form-fields"
import { FieldGroup } from "@/components/ui/field"
import { useForm } from "@/hooks/use-form"
import { formatCurrency } from "@/lib/format/number-format"
import {
  createSavingGoalSchema,
  toDateOnly,
  type SavingGoalInput,
} from "@/lib/saving-goal/saving-goal-validation"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"

import { createSavingGoal, updateSavingGoal } from "../../actions"
import { useSavingsContext } from "../../context/savings-context"
import { useValidationMessages } from "../use-validation-messages"

type GoalFormProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The goal to edit; without it the form creates one. */
  goal?: SavingGoal
}

function defaultValues(goal?: SavingGoal): SavingGoalInput {
  return {
    title: goal?.title ?? "",
    description: goal?.description ?? "",
    targetAmount: goal ? String(goal.targetAmount) : "",
    accountId: goal?.accountId ?? "",
    targetDate: goal?.targetDate ? parseISO(goal.targetDate) : undefined,
    initialAmount: "",
  }
}

export function GoalForm({ open, onOpenChange, goal }: GoalFormProps) {
  const t = useTranslations("savings.form")
  const { accounts, availableOn } = useSavingsContext()
  const messages = useValidationMessages()
  const schema = useMemo(
    () => createSavingGoalSchema(messages, goal ? "edit" : "create"),
    [messages, goal]
  )
  const form = useForm<SavingGoalInput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(goal),
  })
  const [error, setError] = useState<string | undefined>(undefined)
  const [isLoading, setIsLoading] = useState(false)
  const formId = goal ? `saving-goal-form-${goal.id}` : "saving-goal-form-new"

  const { reset } = form
  useEffect(() => {
    if (open) {
      reset(defaultValues(goal))
    }
  }, [goal, open, reset])

  // Once money is set aside the account is fixed, so offer only that one.
  // It may be archived, in which case it isn't among `accounts`.
  const accountLocked = goal !== undefined && goal.savedAmount > 0
  const accountOptions = useMemo(() => {
    const options =
      accountLocked && goal.account
        ? [goal.account]
        : [
            ...accounts,
            ...(goal?.account && !accounts.some((a) => a.id === goal.accountId)
              ? [goal.account]
              : []),
          ]
    return options.map((account) => ({
      value: account.id,
      label: t("accountOption", {
        name: account.name,
        amount: formatCurrency(availableOn(account), account.currency),
      }),
    }))
  }, [accountLocked, accounts, availableOn, goal, t])

  const selectedAccount = accounts.find(
    (account) => account.id === form.watch("accountId")
  )

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setError(undefined)
    onOpenChange(nextOpen)
  }

  async function onSubmit(values: SavingGoalInput) {
    setIsLoading(true)
    const formData = new FormData()
    formData.append("title", values.title)
    formData.append("description", values.description)
    formData.append("targetAmount", values.targetAmount)
    formData.append("accountId", values.accountId)
    formData.append("targetDate", toDateOnly(values.targetDate))
    if (goal) {
      formData.append("id", goal.id)
    } else {
      formData.append("initialAmount", values.initialAmount ?? "")
    }

    const { error } = goal
      ? await updateSavingGoal(formData)
      : await createSavingGoal(formData)
    setIsLoading(false)

    if (error) {
      setError(error)
      return
    }
    handleOpenChange(false)
    toast.success(goal ? t("updatedSuccess") : t("createdSuccess"), {
      position: "top-right",
    })
  }

  return (
    <FormSheetWrapper
      title={goal ? t("editTitle") : t("addTitle")}
      formId={formId}
      open={open}
      onOpenChange={handleOpenChange}
      error={error}
      isLoading={isLoading}
    >
      <form onSubmit={form.handleSubmit(onSubmit)} id={formId}>
        <FieldGroup className="max-h-[calc(100dvh-200px)] overflow-y-auto">
          <Controller
            control={form.control}
            name="title"
            render={({ field, fieldState }) => (
              <InputFormField
                label={t("title")}
                placeholder={t("titlePlaceholder")}
                field={field}
                fieldState={fieldState}
              />
            )}
          />
          <Controller
            control={form.control}
            name="targetAmount"
            render={({ field, fieldState }) => (
              <InputFormField
                label={t("targetAmount")}
                field={field}
                fieldState={fieldState}
              />
            )}
          />
          <Controller
            control={form.control}
            name="accountId"
            render={({ field, fieldState }) => (
              <SelectFormField
                label={t("account")}
                field={field}
                fieldState={fieldState}
                options={accountOptions}
                addOptionUrl="/accounts"
                description={accountLocked ? t("accountLocked") : undefined}
              />
            )}
          />
          {goal ? null : (
            <Controller
              control={form.control}
              name="initialAmount"
              render={({ field, fieldState }) => (
                <InputFormField
                  label={t("initialAmount")}
                  field={field}
                  fieldState={fieldState}
                  description={
                    selectedAccount
                      ? t("initialAmountHint", {
                          amount: formatCurrency(
                            Math.max(0, availableOn(selectedAccount)),
                            selectedAccount.currency
                          ),
                        })
                      : undefined
                  }
                />
              )}
            />
          )}
          <Controller
            control={form.control}
            name="targetDate"
            render={({ field, fieldState }) => (
              <DateFormField
                label={t("targetDate")}
                field={field}
                fieldState={fieldState}
              />
            )}
          />
          <Controller
            control={form.control}
            name="description"
            render={({ field, fieldState }) => (
              <TextareaFormField
                label={t("description")}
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
