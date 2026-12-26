import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"

import { TransactionExample } from "./transaction-example"

export async function AccountsSection() {
  const t = await getTranslations("landing.accounts")

  return (
    <Section id="accounts" containerClassName="space-y-12 md:space-y-16">
      <div className="space-y-6">
        <SectionTitle>{t("title")}</SectionTitle>
        <SectionText>{t("description")}</SectionText>
      </div>
      <TransactionExample />
    </Section>
  )
}
