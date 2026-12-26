import { TransactionsHeader } from "./_components/header"
import { TransactionTable } from "./_components/transaction-table"
import { listTransactions } from "@/lib/supabase/queries/transaction"
import { listAccounts } from "@/lib/supabase/queries/account"
import { listTransactionCategories } from "@/lib/supabase/queries/transaction-category"

export default async function TransactionsPage() {
  const [{ data, error }, { data: accounts }, { data: transactionCategories }] =
    await Promise.all([
      listTransactions(),
      listAccounts({ includeArchived: false }),
      listTransactionCategories(),
    ])
  const transactionCategoriesOptions = transactionCategories?.filter(
    (category) => category.type !== "subscription"
  )

  if (error) {
    return (
      <div>
        <h1>Error</h1>
        <p>{error}</p>
      </div>
    )
  }

  return (
    <div>
      <TransactionsHeader
        accounts={accounts ?? []}
        transactionCategories={transactionCategoriesOptions ?? []}
      />
      <div className="p-4">
        <TransactionTable
          transactions={data ?? []}
          accounts={accounts ?? []}
          transactionCategories={transactionCategoriesOptions ?? []}
        />
      </div>
    </div>
  )
}
