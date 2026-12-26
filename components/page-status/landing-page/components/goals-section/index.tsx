import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"

import { GoalExample } from "./goal-example"

export async function GoalsSection() {
  const t = await getTranslations("landing.goals")

  return (
    <Section id="goals" containerClassName="space-y-12 md:space-y-16">
      <div className="grid items-end gap-6 lg:grid-cols-2 lg:gap-14">
        <SectionTitle className="max-w-[14ch]">{t("title")}</SectionTitle>
        <SectionText>{t("description")}</SectionText>
      </div>
      <GoalExample />
    </Section>
  )
}
