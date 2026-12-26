import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { LocaleButton } from "@/components/page-status/landing-page/components/ui/locale-button"
import {
  LOGIN_PATH,
  REPOSITORY_URL,
  SECTION_LINKS,
} from "@/components/page-status/landing-page/lib/links"
import { LogoSvg } from "@/components/svg/app-logo/logo"

const linkClass =
  "inline-block rounded-md py-1.5 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"

export async function Footer() {
  const t = await getTranslations("landing.page")

  return (
    <footer className="mx-auto w-full max-w-7xl px-5 pt-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-8">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <LogoSvg size={30} className="text-white" aria-hidden />
          FinSanctuary
        </p>
        <nav aria-label={t("footerNav")}>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {SECTION_LINKS.map((id) => (
              <li key={id}>
                <a href={`#${id}`} className={linkClass}>
                  {t(`links.${id}`)}
                </a>
              </li>
            ))}
            <li>
              <a href={REPOSITORY_URL} className={linkClass}>
                GitHub
              </a>
            </li>
            <li>
              <Link href={LOGIN_PATH} className={linkClass}>
                {t("signIn")}
              </Link>
            </li>
            <li>
              <LocaleButton className={linkClass} />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  )
}
