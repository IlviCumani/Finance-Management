import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { MoneyNote } from "@/components/page-status/landing-page/components/ui/money-note"
import { REGISTER_PATH } from "@/components/page-status/landing-page/lib/links"
import {
  BIKE,
  TRIP,
  currentBalance,
  formatEuros,
  goalExample,
} from "@/components/page-status/landing-page/lib/sample-data"
import { Button } from "@/components/ui/button"

export async function HeroSection() {
  const t = await getTranslations("landing")
  const balance = currentBalance("everyday")

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-5 pt-8 pb-10 sm:px-8 md:min-h-[calc(100svh-4rem)] md:gap-12 md:pt-14">
      <div className="grid items-end gap-6 lg:grid-cols-[1.55fr_1fr] lg:gap-14">
        <h1 className="text-[clamp(2.75rem,7.4vw,6.25rem)] leading-[0.98] font-semibold tracking-[-0.035em] text-balance">
          {t("hero.title")}
        </h1>
        <div className="flex flex-col items-start gap-6 lg:pb-2">
          <p className="max-w-[44ch] text-lg leading-relaxed text-pretty text-muted-foreground">
            {t("hero.description")}
          </p>
          <Button asChild className="h-12 px-6 text-base">
            <Link href={REGISTER_PATH}>{t("page.createAccount")}</Link>
          </Button>
        </div>
      </div>
      <figure className="flex min-h-[25rem] flex-1 flex-col gap-3 md:min-h-[20rem]">
        <MoneyNote
          cutOnLoad
          total={balance}
          className="flex-1"
          segments={[
            {
              id: "free",
              label: t("hero.available"),
              amount: goalExample(BIKE.saved, false).available,
              tone: "green",
            },
            {
              id: "trip",
              label: t("goals.trip"),
              amount: TRIP.saved,
              tone: "marigold",
            },
            {
              id: "bike",
              label: t("goals.bike"),
              amount: BIKE.saved,
              tone: "sky",
            },
          ]}
        />
        <figcaption className="text-sm text-muted-foreground">
          {t("hero.caption", { balance: formatEuros(balance) })}
        </figcaption>
      </figure>
    </section>
  )
}
