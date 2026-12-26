import { getTranslations } from "next-intl/server"

import {
  ACCOUNT_IDS,
  BALANCE_HISTORY,
  currentBalance,
  formatEuros,
} from "@/components/page-status/landing-page/lib/sample-data"

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun"] as const
const Y_MAX = 6000
const GRID = [0, 2000, 4000, 6000]

const LINE_COLORS = {
  everyday: "text-trend-everyday",
  savings: "text-trend-savings",
  cash: "text-trend-cash",
}

const yPercent = (amount: number) => 100 - (amount / Y_MAX) * 100

/** Balance of each account over six months, as on the app's dashboard. */
export async function BalanceTrend() {
  const t = await getTranslations("landing.dashboard")
  const tAccounts = await getTranslations("landing.accounts")

  return (
    <div>
      <h3 className="font-medium">{t("trend")}</h3>
      <div className="mt-6 flex gap-3">
        <div className="relative h-56 flex-1 md:h-72">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            {GRID.map((amount) => (
              <line
                key={amount}
                x1={0}
                x2={100}
                y1={yPercent(amount)}
                y2={yPercent(amount)}
                className="stroke-border"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {ACCOUNT_IDS.map((id) => (
              <polyline
                key={id}
                points={BALANCE_HISTORY[id]
                  .map(
                    (amount, month) =>
                      `${(month / (MONTHS.length - 1)) * 100},${yPercent(amount)}`
                  )
                  .join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className={LINE_COLORS[id]}
              />
            ))}
          </svg>
        </div>
        <ul className="relative w-22 text-sm leading-tight">
          {ACCOUNT_IDS.map((id) => (
            <li
              key={id}
              className="absolute left-0 -translate-y-1/2"
              style={{ top: `${yPercent(currentBalance(id))}%` }}
            >
              <span className="block font-medium">
                {tAccounts(`names.${id}`)}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {formatEuros(currentBalance(id))}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div
        aria-hidden
        className="mt-3 mr-25 flex justify-between text-sm text-muted-foreground"
      >
        {MONTHS.map((month) => (
          <span key={month} className="max-sm:not-first:not-last:hidden">
            {t(`months.${month}`)}
          </span>
        ))}
      </div>
    </div>
  )
}
