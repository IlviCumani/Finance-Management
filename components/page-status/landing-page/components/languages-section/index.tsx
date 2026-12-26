import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"

import { LanguageTiles } from "./language-tiles"
import { ThemeButtons } from "./theme-buttons"

export async function LanguagesSection() {
  const t = await getTranslations("landing.languages")

  return (
    <Section id="languages" containerClassName="space-y-12">
      <SectionTitle>{t("title")}</SectionTitle>
      <LanguageTiles />
      <div className="grid gap-10 md:grid-cols-2 md:gap-14">
        <div className="space-y-3">
          <h3 className="text-2xl font-medium tracking-tight">
            {t("currenciesTitle")}
          </h3>
          <SectionText>{t("currencies")}</SectionText>
        </div>
        <div className="space-y-3">
          <h3 className="text-2xl font-medium tracking-tight">
            {t("themeTitle")}
          </h3>
          <SectionText>{t("theme")}</SectionText>
          <ThemeButtons />
        </div>
      </div>
    </Section>
  )
}
