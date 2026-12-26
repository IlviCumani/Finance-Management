import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"
import { REPOSITORY_URL } from "@/components/page-status/landing-page/lib/links"

const FACTS = ["manual", "own", "open"] as const

export async function PrivacySection() {
  const t = await getTranslations("landing.privacy")

  return (
    <Section
      id="privacy"
      className="bg-muted"
      containerClassName="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-16"
    >
      <SectionTitle className="max-w-[16ch] lg:sticky lg:top-28 lg:self-start">
        {t("title")}
      </SectionTitle>
      <dl className="space-y-12">
        {FACTS.map((fact) => (
          <div key={fact} className="space-y-2">
            <dt className="text-2xl font-medium tracking-tight md:text-3xl">
              {t(`${fact}.title`)}
            </dt>
            <dd className="max-w-[52ch] text-lg leading-relaxed text-pretty text-muted-foreground">
              {t(`${fact}.text`)}
              {fact === "open" ? (
                <>
                  {" "}
                  <a
                    href={REPOSITORY_URL}
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    {t("source")}
                  </a>
                </>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
