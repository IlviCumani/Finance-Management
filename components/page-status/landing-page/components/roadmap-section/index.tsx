import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"

const STAGES = [
  {
    id: "now",
    items: [
      "accounts",
      "transactions",
      "subscriptions",
      "budgets",
      "goals",
      "dashboard",
    ],
  },
  { id: "next", items: ["analytics", "notifications", "reports", "export"] },
  { id: "later", items: ["insights", "receipts", "banks", "mobile"] },
] as const

export async function RoadmapSection() {
  const t = await getTranslations("landing.roadmap")

  return (
    <Section id="roadmap" containerClassName="space-y-14">
      <div className="space-y-6">
        <SectionTitle>{t("title")}</SectionTitle>
        <SectionText>{t("description")}</SectionText>
      </div>
      <ol className="grid gap-12 md:grid-cols-[1.3fr_1fr_1fr] md:gap-8">
        {STAGES.map(({ id, items }) => (
          <li key={id}>
            <h3
              className={
                id === "now"
                  ? "text-lg font-medium text-primary dark:text-emerald-400"
                  : "text-lg font-medium text-muted-foreground"
              }
            >
              {t(`stages.${id}`)}
            </h3>
            <ul
              className={
                id === "now"
                  ? "mt-5 space-y-2 text-3xl font-medium tracking-tight"
                  : "mt-5 space-y-3 text-xl"
              }
            >
              {items.map((item) => (
                <li key={item}>{t(`items.${item}`)}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Section>
  )
}
