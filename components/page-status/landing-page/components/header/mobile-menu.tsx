"use client"

import { Menu01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { useTranslations } from "next-intl"

import { useLocaleSwitch } from "@/components/page-status/landing-page/components/ui/locale-button"
import {
  LOGIN_PATH,
  SECTION_LINKS,
} from "@/components/page-status/landing-page/lib/links"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function MobileMenu() {
  const t = useTranslations("landing.page")
  const { locale, switchTo } = useLocaleSwitch()
  const other = locale === "en" ? "sq" : "en"

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="-mr-2 lg:hidden"
          aria-label={t("openMenu")}
        >
          <HugeiconsIcon icon={Menu01Icon} className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 [&_a]:py-2.5">
        {SECTION_LINKS.map((id) => (
          <DropdownMenuItem key={id} asChild>
            <a href={`#${id}`}>{t(`links.${id}`)}</a>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={LOGIN_PATH}>{t("signIn")}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          lang={other}
          className="py-2.5"
          onSelect={() => switchTo(other)}
        >
          {other === "sq" ? "Shqip" : "English"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
