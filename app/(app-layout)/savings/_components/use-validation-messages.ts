import { useTranslations } from "next-intl"
import { useMemo } from "react"

import type { SavingGoalValidationMessages } from "@/lib/saving-goal/saving-goal-validation"

/** The translated messages the shared savings schemas need. */
export function useValidationMessages(): SavingGoalValidationMessages {
  const t = useTranslations("savings.validation")

  return useMemo(
    () => ({
      titleRequired: t("titleRequired"),
      amountRequired: t("amountRequired"),
      amountWholeNumber: t("amountWholeNumber"),
      amountMin: t("amountMin"),
      accountRequired: t("accountRequired"),
      targetDatePast: t("targetDatePast"),
      transactionCategoryRequired: t("transactionCategoryRequired"),
      transactionDateRequired: t("transactionDateRequired"),
      transactionDateFuture: t("transactionDateFuture"),
      tooManyImages: t("tooManyImages"),
    }),
    [t]
  )
}
