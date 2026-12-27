import { listAccounts } from "@/lib/supabase/queries/account"
import { listTransactions } from "@/lib/supabase/queries/transaction"
import { listTransactionCategories } from "@/lib/supabase/queries/transaction-category"
import {
  hasTransactionFilters,
  matchesTransactionFilters,
  parseTransactionFilters,
} from "@/lib/transaction/filters"

import { ActiveFilters } from "./_components/active-filters"
import { TransactionsHeader } from "./_components/header"
import { TransactionTable } from "./_components/transaction-table"

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | Array<string> | undefined>>
}) {
  const filters = parseTransactionFilters(await searchParams)
  const [{ data, error }, { data: accounts }, { data: transactionCategories }] =
    await Promise.all([
      listTransactions({ from: filters.from, to: filters.to }),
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

  const transactions = (data ?? []).filter((transaction) =>
    matchesTransactionFilters(transaction, filters)
  )
  // Archived accounts aren't in `accounts`, so look in the rows first.
  const filteredAccount = filters.account
    ? (transactions
        .flatMap((t) => [t.account, t.transferredToAccount])
        .find((account) => account?.id === filters.account) ??
      accounts?.find((account) => account.id === filters.account))
    : undefined

  return (
    <div>
      <TransactionsHeader
        accounts={accounts ?? []}
        transactionCategories={transactionCategoriesOptions ?? []}
      />
      <div className="flex flex-col gap-4 p-4">
        {hasTransactionFilters(filters) ? (
          <ActiveFilters
            filters={filters}
            accountName={filteredAccount?.name}
            categoryName={
              transactionCategories?.find(
                (category) => category.id === filters.category
              )?.name
            }
          />
        ) : null}
        <TransactionTable
          transactions={transactions}
          accounts={accounts ?? []}
          transactionCategories={transactionCategoriesOptions ?? []}
        />
      </div>
    </div>
  )
}
