import { getTranslations } from "next-intl/server"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { listAccounts } from "@/lib/supabase/queries/account"
import { listSavingGoals } from "@/lib/supabase/queries/saving-goal"
import { listTransactionCategories } from "@/lib/supabase/queries/transaction-category"
import { getUserDb } from "@/lib/supabase/user-db"

import { GoalGrid } from "./_components/goal-grid"
import { SavingsHeader } from "./_components/header"
import { SavingsSummary } from "./_components/savings-summary"
import { SavingsProvider } from "./context/savings-context"

export default async function SavingsPage() {
  const t = await getTranslations("savings.page")
  const [{ userId }, goals, accounts, transactionCategories] =
    await Promise.all([
      getUserDb(),
      listSavingGoals(),
      listAccounts({ includeArchived: false }),
      listTransactionCategories(),
    ])
  const error = goals.error ?? accounts.error ?? transactionCategories.error

  return (
    <SavingsProvider
      userId={userId}
      goals={goals.data ?? []}
      accounts={accounts.data ?? []}
      transactionCategories={transactionCategories.data ?? []}
    >
      <div>
        <SavingsHeader />
        <div className="space-y-4 p-4">
          {error ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>{t("fetchError")}</EmptyTitle>
                <EmptyDescription>{error}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <SavingsSummary />
              <GoalGrid />
            </>
          )}
        </div>
      </div>
    </SavingsProvider>
  )
}
