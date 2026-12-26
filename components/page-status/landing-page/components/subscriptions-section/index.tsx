import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"

import { SubscriptionExample } from "./subscription-example"

export async function SubscriptionsSection() {
  const t = await getTranslations("landing.subscriptions")

  return (
    <Section
      id="subscriptions"
      className="bg-note-forest text-note-green-ink"
      containerClassName="grid gap-14 lg:grid-cols-[1fr_1.15fr] lg:gap-20"
    >
      <div className="space-y-6">
        <SectionTitle>{t("title")}</SectionTitle>
        <SectionText className="text-note-green-ink/80">
          {t("description")}
        </SectionText>
      </div>
      <SubscriptionExample />
    </Section>
  )
}
