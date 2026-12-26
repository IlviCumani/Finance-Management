import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { NoteTile } from "@/components/page-status/landing-page/components/ui/money-note"
import {
  LOGIN_PATH,
  REGISTER_PATH,
} from "@/components/page-status/landing-page/lib/links"
import { Button } from "@/components/ui/button"

export async function ClosingSection() {
  const t = await getTranslations("landing")

  return (
    <section className="mx-auto w-full max-w-7xl px-5 pb-10 sm:px-8 md:pb-16">
      <NoteTile
        tone="green"
        className="flex min-h-[28rem] flex-col justify-between gap-12 rounded-[2rem] p-7 md:min-h-[34rem] md:p-14"
      >
        <h2 className="relative max-w-[13ch] text-5xl leading-none font-semibold tracking-[-0.03em] text-balance md:text-8xl">
          {t("closing.title")}
        </h2>
        <div className="relative flex flex-wrap items-end justify-between gap-8">
          <p className="max-w-[40ch] text-lg leading-relaxed text-pretty md:text-xl">
            {t("closing.description")}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button
              asChild
              className="h-12 bg-white px-6 text-base text-note-ink hover:bg-white/90 focus-visible:ring-white/60"
            >
              <Link href={REGISTER_PATH}>{t("page.createAccount")}</Link>
            </Button>
            <Link
              href={LOGIN_PATH}
              className="rounded-md py-2 font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-white/60"
            >
              {t("page.signIn")}
            </Link>
          </div>
        </div>
      </NoteTile>
    </section>
  )
}
