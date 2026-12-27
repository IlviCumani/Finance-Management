"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"

import { PageHeader } from "@/app/(app-layout)/_components/page-header"

export function DashboardHeader({ children }: { children?: ReactNode }) {
  const t = useTranslations("dashboard.page")

  return (
    <PageHeader title={t("title")} description={t("description")}>
      {children}
    </PageHeader>
  )
}
