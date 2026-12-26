"use client"

import { PlusSignCircleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useTranslations } from "next-intl"
import { useState } from "react"

import { PageHeader } from "@/app/(app-layout)/_components/page-header"
import { Button } from "@/components/ui/button"

import { GoalForm } from "../goal-form"

export function SavingsHeader() {
  const t = useTranslations("savings.page")
  const [open, setOpen] = useState(false)

  return (
    <PageHeader title={t("title")} description={t("description")}>
      <div>
        <Button onClick={() => setOpen(true)}>
          <HugeiconsIcon icon={PlusSignCircleIcon} />
          {t("addGoal")}
        </Button>
      </div>
      <GoalForm open={open} onOpenChange={setOpen} />
    </PageHeader>
  )
}
