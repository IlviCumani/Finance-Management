import Link from "next/link"
import { getTranslations } from "next-intl/server"

import {
  LOGIN_PATH,
  REGISTER_PATH,
  SECTION_LINKS,
} from "@/components/page-status/landing-page/lib/links"
import { LocaleButton } from "@/components/page-status/landing-page/components/ui/locale-button"
import { LogoSvg } from "@/components/svg/app-logo/logo"
import { Button } from "@/components/ui/button"

import { MobileMenu } from "./mobile-menu"

const linkClass =
  "rounded-md text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"

export async function Header() {
  const t = await getTranslations("landing.page")

  return (
    <header className="sticky top-0 z-40 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-6 px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LogoSvg size={30} className="text-white" aria-hidden />
          FinSanctuary
        </Link>
        <nav
          aria-label={t("mainNav")}
          className="ml-4 hidden items-center gap-6 lg:flex"
        >
          {SECTION_LINKS.map((id) => (
            <a key={id} href={`#${id}`} className={linkClass}>
              {t(`links.${id}`)}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-5">
          <LocaleButton className={`${linkClass} hidden lg:block`} />
          <Link href={LOGIN_PATH} className={`${linkClass} hidden sm:block`}>
            {t("signIn")}
          </Link>
          <Button asChild className="max-[23.5rem]:hidden">
            <Link href={REGISTER_PATH}>{t("createAccountShort")}</Link>
          </Button>
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}
