import { endOfDay, startOfDay } from "date-fns"

import { parseDateParam, toDateParam } from "@/lib/format/date-format"
import type { Transaction } from "@/types/transaction/transaction-types"
import {
  TransactionCategoryTypeEnum,
  type TransactionCategoryType,
} from "@/types/transaction-category/transaction-category-types"

/**
 * Filters the transactions page reads from its URL. Every field is optional;
 * an absent field doesn't filter. `from` is the start of a day and `to` the
 * end of one.
 */
export type TransactionFilters = {
  from?: Date
  to?: Date
  /** Matches the source account or the account a transfer went to. */
  account?: string
  category?: string
  type?: TransactionCategoryType
  /** Matches the whole name, ignoring case and surrounding spaces. */
  name?: string
}

type SearchParams = Record<string, string | Array<string> | undefined>

const TYPES: ReadonlyArray<string> = Object.values(TransactionCategoryTypeEnum)

function first(value: string | Array<string> | undefined): string | undefined {
  const text = (Array.isArray(value) ? value[0] : value)?.trim()
  return text ? text : undefined
}

function isTransactionType(value: string): value is TransactionCategoryType {
  return TYPES.includes(value)
}

/** Reads the filters from search params, dropping invalid values. */
export function parseTransactionFilters(
  params: SearchParams
): TransactionFilters {
  let from = parseDateParam(first(params.from))
  let to = parseDateParam(first(params.to))
  if (from && to && from > to) {
    ;[from, to] = [to, from]
  }
  const type = first(params.type)

  const filters: TransactionFilters = {
    from: from && startOfDay(from),
    to: to && endOfDay(to),
    account: first(params.account),
    category: first(params.category),
    type: type && isTransactionType(type) ? type : undefined,
    name: first(params.name),
  }
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined)
  )
}

export function hasTransactionFilters(filters: TransactionFilters): boolean {
  return Object.values(filters).some((value) => value !== undefined)
}

/**
 * Whether a transaction passes the filters other than the dates, which
 * `listTransactions` applies in the query.
 */
export function matchesTransactionFilters(
  transaction: Transaction,
  filters: TransactionFilters
): boolean {
  const { account, category, type, name } = filters
  if (
    account !== undefined &&
    transaction.account?.id !== account &&
    transaction.transferredToAccount?.id !== account
  ) {
    return false
  }
  if (
    category !== undefined &&
    transaction.transactionCategory?.id !== category
  ) {
    return false
  }
  if (type !== undefined && transaction.transactionType !== type) {
    return false
  }
  if (
    name !== undefined &&
    transaction.name.trim().toLowerCase() !== name.toLowerCase()
  ) {
    return false
  }
  return true
}

/** A link to the transactions page showing only the matching rows. */
export function transactionsHref(filters: TransactionFilters): string {
  const params = new URLSearchParams()
  if (filters.from) params.set("from", toDateParam(filters.from))
  if (filters.to) params.set("to", toDateParam(filters.to))
  if (filters.account) params.set("account", filters.account)
  if (filters.category) params.set("category", filters.category)
  if (filters.type) params.set("type", filters.type)
  if (filters.name) params.set("name", filters.name)

  const query = params.toString()
  return query ? `/transactions?${query}` : "/transactions"
}
