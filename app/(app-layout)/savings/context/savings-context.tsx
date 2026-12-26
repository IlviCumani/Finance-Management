"use client"

import { createContext, useContext, useMemo } from "react"

import { availableBalance, reservedByAccount } from "@/lib/saving-goal/progress"
import type { Account } from "@/types/account/account-types"
import type { SavingGoal } from "@/types/saving-goal/saving-goal-types"
import {
  TransactionCategoryTypeEnum,
  type TransactionCategory,
} from "@/types/transaction-category/transaction-category-types"

type SavingsContextType = {
  /** The signed-in user, whose storage folder images are uploaded to. */
  userId: string
  goals: Array<SavingGoal>
  /** Accounts offered in the goal form: not archived. */
  accounts: Array<Account>
  expenseCategories: Array<TransactionCategory>
  /** An account's balance minus what its active goals have set aside. */
  availableOn: (account: Account) => number
}

const SavingsContext = createContext<SavingsContextType | null>(null)

type SavingsProviderProps = {
  children: React.ReactNode
  userId: string
  goals: Array<SavingGoal>
  accounts: Array<Account>
  transactionCategories: Array<TransactionCategory>
}

export function SavingsProvider({
  children,
  userId,
  goals,
  accounts,
  transactionCategories,
}: SavingsProviderProps) {
  const value = useMemo(() => {
    const reserved = reservedByAccount(goals)
    return {
      userId,
      goals,
      accounts,
      expenseCategories: transactionCategories.filter(
        (category) => category.type === TransactionCategoryTypeEnum.EXPENSE
      ),
      availableOn: (account: Account) =>
        availableBalance(account.currentBalance, reserved.get(account.id) ?? 0),
    }
  }, [userId, goals, accounts, transactionCategories])

  return (
    <SavingsContext.Provider value={value}>{children}</SavingsContext.Provider>
  )
}

export function useSavingsContext() {
  const context = useContext(SavingsContext)
  if (!context) {
    throw new Error("useSavingsContext must be used within a SavingsProvider")
  }
  return context
}
