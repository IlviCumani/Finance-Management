import { LinkSquare01Icon, Wallet01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ColorBadge } from "@/components/ui/color-badge"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { MultiProgress } from "@/components/ui/progress"
import { formatSignedCurrency } from "@/lib/format/number-format"
import type { Account } from "@/types/account/account-types"

const SEGMENT_COLOURS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

/**
 * Each account's share of the money held. Only positive balances count
 * towards the shares; an overdrawn account is listed without one.
 */
export async function AccountsDistribution({
  accounts,
}: {
  accounts: Array<Account>
}) {
  const t = await getTranslations("dashboard.accountsDistribution")

  // An archived account that is empty holds nothing worth listing.
  const listed = accounts
    .filter((account) => !account.isArchived || account.currentBalance !== 0)
    .sort((a, b) => b.currentBalance - a.currentBalance)
  const held = listed.reduce(
    (acc, account) => acc + Math.max(0, account.currentBalance),
    0
  )
  const shareOf = (account: Account) =>
    held > 0 ? (Math.max(0, account.currentBalance) / held) * 100 : 0
  const colourOf = (index: number) =>
    SEGMENT_COLOURS[index % SEGMENT_COLOURS.length]

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        {listed.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={Wallet01Icon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/accounts">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToAccounts")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            {held > 0 ? (
              <MultiProgress
                className="h-2.5"
                value={listed.map((account, index) => ({
                  label: account.name,
                  value: Math.round(shareOf(account) * 10) / 10,
                  color: colourOf(index),
                }))}
              />
            ) : null}
            <ul className="flex flex-col gap-3 text-sm">
              {listed.map((account, index) => (
                <li key={account.id} className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-[3px]"
                    style={{ backgroundColor: colourOf(index) }}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {account.name}
                  </span>
                  {account.isArchived ? (
                    <ColorBadge color="gray">{t("archived")}</ColorBadge>
                  ) : null}
                  <span className="font-medium tabular-nums">
                    {formatSignedCurrency(
                      account.currentBalance,
                      account.currency
                    )}
                  </span>
                  <span className="w-12 text-right text-muted-foreground tabular-nums">
                    {account.currentBalance > 0
                      ? t("share", { value: Math.round(shareOf(account)) })
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
