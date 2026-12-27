import { InboxIcon, LinkSquare01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { formatCurrency } from "@/lib/format/number-format"
import { getInitials } from "@/lib/format/text-format"
import { getLogoDevUrl } from "@/lib/utils"

type RecurringSubscriptionsProps = {
  items: Array<{ id: string; name: string; amount: number }>
  total: number
}

export async function RecurringSubscriptions({
  items,
  total,
}: RecurringSubscriptionsProps) {
  const t = await getTranslations("dashboard.recurringSubscriptions")

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex max-h-[420px] flex-1 flex-col gap-2 overflow-y-auto">
        {items.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HugeiconsIcon icon={InboxIcon} className="size-4" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild variant="outline">
                <Link href="/recurring-transactions">
                  <HugeiconsIcon icon={LinkSquare01Icon} />
                  {t("goToRecurring")}
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          items.map((item) => (
            <Item key={item.id} variant="muted" size="sm">
              <ItemMedia>
                <Avatar className="size-8">
                  <AvatarImage src={getLogoDevUrl(item.name)} alt="" />
                  <AvatarFallback>{getInitials(item.name)}</AvatarFallback>
                </Avatar>
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{item.name}</ItemTitle>
              </ItemContent>
              <ItemContent className="flex-none text-right">
                <ItemDescription className="tabular-nums">
                  {formatCurrency(item.amount)}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))
        )}
      </CardContent>
      {items.length === 0 ? null : (
        <CardFooter className="justify-between border-t text-sm">
          <span className="text-muted-foreground">{t("totalMonthly")}</span>
          <span className="text-base font-medium tabular-nums">
            {formatCurrency(total)}
          </span>
        </CardFooter>
      )}
    </Card>
  )
}
