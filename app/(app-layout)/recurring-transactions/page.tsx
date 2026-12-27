import { RecurringTransactionsHeader } from "./_components/header"
import { RecurringTransactionsGrid } from "./_components/recurring-transactions-grid"
import { listAccounts } from "@/lib/supabase/queries/account"
import { listRecurringTransactions } from "@/lib/supabase/queries/recurring-transaction"

export default async function SubscriptionsPage() {
  const [{ data: recurringTransactions }, { data: accounts }] =
    await Promise.all([
      listRecurringTransactions(),
      listAccounts({ includeArchived: false }),
    ])
  return (
    <div className="flex h-full flex-col">
      <RecurringTransactionsHeader accounts={accounts ?? []} />
      <div className="flex-1 p-4">
        <RecurringTransactionsGrid
          recurringTransactions={recurringTransactions ?? []}
          accounts={accounts ?? []}
        />
      </div>
    </div>
  )
}
