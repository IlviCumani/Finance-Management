import { getTranslations } from "next-intl/server"

import {
  Section,
  SectionText,
  SectionTitle,
} from "@/components/page-status/landing-page/components/ui/section"
import {
  EXPENSES,
  formatEuros,
  MONTHLY_EXPENSES,
  MONTHLY_INCOME,
  totalBalance,
} from "@/components/page-status/landing-page/lib/sample-data"

import { BalanceTrend } from "./balance-trend"

export async function DashboardSection() {
  const t = await getTranslations("landing.dashboard")
  const tBudgets = await getTranslations("landing.budgets")
  const largest = Math.max(...EXPENSES.map(({ amount }) => amount))
  const figures = [
    { id: "balance", amount: totalBalance() },
    { id: "income", amount: MONTHLY_INCOME },
    { id: "expenses", amount: MONTHLY_EXPENSES },
  ] as const

  return (
    <Section id="dashboard" containerClassName="space-y-12 md:space-y-16">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 text-center">
        <SectionTitle>{t("title")}</SectionTitle>
        <SectionText>{t("description")}</SectionText>
      </div>
      <figure className="space-y-3">
        <div className="rounded-3xl bg-card p-5 shadow-2xl ring-1 shadow-note-forest/15 ring-foreground/10 md:rounded-4xl md:p-10">
          <dl className="grid gap-6 sm:grid-cols-3">
            {figures.map(({ id, amount }) => (
              <div key={id}>
                <dt className="text-muted-foreground">{t(id)}</dt>
                <dd className="text-4xl font-semibold tracking-tight tabular-nums">
                  {formatEuros(amount)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-12 grid gap-12 lg:grid-cols-[1.7fr_1fr] lg:gap-16">
            <BalanceTrend />
            <div>
              <h3 className="font-medium">{t("breakdown")}</h3>
              <ul className="mt-6 space-y-5">
                {EXPENSES.map(({ id, amount }) => (
                  <li key={id} className="space-y-1.5">
                    <p className="flex justify-between gap-4">
                      <span>{tBudgets(`names.${id}`)}</span>
                      <span className="tabular-nums">
                        {formatEuros(amount)}
                      </span>
                    </p>
                    <div
                      className="h-2.5 rounded-r-sm bg-chart-3"
                      style={{ width: `${(amount / largest) * 100}%` }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <figcaption className="text-center text-sm text-muted-foreground">
          {t("caption")}
        </figcaption>
      </figure>
    </Section>
  )
}
