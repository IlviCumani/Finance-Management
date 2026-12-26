import { Alert02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"
import {
  BUDGETS,
  budgetStatus,
  formatEuros,
} from "@/components/page-status/landing-page/lib/sample-data"
import { cn } from "@/lib/utils"

/** The bars run a little past the limit so that overspending has room. */
const SCALE_MAX = 125

const BAR_COLORS = {
  ok: "bg-note-green",
  near: "bg-amber-400",
  over: "bg-red-600/85",
}

export async function BudgetsSection() {
  const t = await getTranslations("landing.budgets")
  const limitPosition = `${100 - (100 / SCALE_MAX) * 100}%`

  return (
    <Section id="budgets" containerClassName="space-y-14 md:space-y-20">
      <div className="space-y-6 md:ml-auto md:w-fit">
        <SectionTitle>{t("title")}</SectionTitle>
        <SectionText>{t("description")}</SectionText>
      </div>
      <ul className="space-y-9">
        {BUDGETS.map(({ id, spent, limit }) => {
          const { percent, status } = budgetStatus(spent, limit)
          const left = limit - spent
          return (
            <li key={id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h3 className="text-2xl font-medium tracking-tight md:text-3xl">
                  {t(`names.${id}`)}
                </h3>
                <p className="flex items-center gap-4 text-lg tabular-nums">
                  {status !== "ok" ? (
                    <span className="flex items-center gap-1.5 font-medium">
                      <HugeiconsIcon
                        icon={
                          status === "near"
                            ? InformationCircleIcon
                            : Alert02Icon
                        }
                        className={cn(
                          "size-5",
                          status === "near"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-red-600 dark:text-red-400"
                        )}
                      />
                      {t(status)}
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    {t("spentOf", {
                      spent: formatEuros(spent),
                      limit: formatEuros(limit),
                    })}
                  </span>
                </p>
              </div>
              <div className="relative h-11 overflow-hidden rounded-xl bg-muted md:h-14">
                <div
                  className={cn("h-full rounded-r-xl", BAR_COLORS[status])}
                  style={{ width: `${(percent / SCALE_MAX) * 100}%` }}
                />
                <div
                  className="absolute inset-y-0 w-0.5 bg-foreground"
                  style={{ right: limitPosition }}
                />
                <p
                  className="absolute inset-y-0 right-0 flex items-center justify-center px-2 text-center text-sm font-medium max-sm:hidden"
                  style={{ width: limitPosition }}
                >
                  {left >= 0 ? t("left", { amount: formatEuros(left) }) : null}
                </p>
              </div>
              <p className={cn("text-sm sm:hidden", left < 0 && "sm:block")}>
                {left >= 0
                  ? t("left", { amount: formatEuros(left) })
                  : t("overBy", { amount: formatEuros(-left) })}
              </p>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
