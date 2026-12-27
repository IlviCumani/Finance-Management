/**
 * An in-memory stand-in for the Supabase query builder, for tests that need
 * to check what was written (balances, owners) rather than which methods were
 * called. Supports the subset the app uses: select (with a column list),
 * insert, update, delete, eq, in, gte, lte, order (repeatable, applied in
 * call order), range, single, maybeSingle and overrideTypes. Like PostgREST
 * with its default "Max rows", a read returns at most 1000 rows. `select()` after a write returns the written rows.
 *
 * `storage` keeps object paths per bucket and supports upload, remove and
 * createSignedUrls. It does not apply storage policies.
 */

type Row = Record<string, unknown>
type Operation = "select" | "insert" | "update" | "delete"
type Response = { data: unknown; error: { message: string } | null }

/** PostgREST's default cap on the rows one request returns. */
export const FAKE_MAX_ROWS = 1000

export type FakeSupabase = ReturnType<typeof createFakeSupabase>

export function createFakeSupabase(
  seed: Record<string, Array<Row>> = {},
  /** Object paths already in each bucket. */
  objects: Record<string, Array<string>> = {}
) {
  const tables = new Map<string, Array<Row>>(
    Object.entries(structuredClone(seed))
  )
  const buckets = new Map<string, Set<string>>(
    Object.entries(objects).map(([bucket, paths]) => [bucket, new Set(paths)])
  )
  const failures: Array<{
    table: string
    operation: Operation
    message: string
  }> = []
  let nextId = 1

  function rows(table: string): Array<Row> {
    if (!tables.has(table)) {
      tables.set(table, [])
    }
    return tables.get(table)!
  }

  function takeFailure(table: string, operation: Operation) {
    const index = failures.findIndex(
      (f) => f.table === table && f.operation === operation
    )
    return index === -1 ? null : failures.splice(index, 1)[0]
  }

  function from(table: string) {
    let operation: Operation = "select"
    let columns: Array<string> | null = null
    let returning = false
    let values: Row | Array<Row> = {}
    let cardinality: "many" | "single" | "maybeSingle" = "many"
    const orderings: Array<{ column: string; ascending: boolean }> = []
    let window: { from: number; to: number } | null = null
    const filters: Array<(row: Row) => boolean> = []

    function execute(): Response {
      const failure = takeFailure(table, operation)
      if (failure) {
        return { data: null, error: { message: failure.message } }
      }

      const all = rows(table)
      const matches = all.filter((row) => filters.every((f) => f(row)))

      if (operation === "insert") {
        const inserted = (Array.isArray(values) ? values : [values]).map(
          (row) => ({ id: `${table}-${nextId++}`, ...row })
        )
        all.push(...inserted)
        return written(inserted)
      }
      if (operation === "update") {
        for (const row of matches) Object.assign(row, values as Row)
        return written(matches)
      }
      if (operation === "delete") {
        tables.set(
          table,
          all.filter((row) => !matches.includes(row))
        )
        return { data: null, error: null }
      }

      const sorted = sortRows(matches, orderings)
      const paged = (
        window ? sorted.slice(window.from, window.to + 1) : sorted
      ).slice(0, FAKE_MAX_ROWS)
      const projected = paged.map((row) => project(row, columns))

      if (cardinality === "many") {
        return { data: projected, error: null }
      }
      if (projected.length === 1) {
        return { data: projected[0], error: null }
      }
      if (projected.length === 0 && cardinality === "maybeSingle") {
        return { data: null, error: null }
      }
      return {
        data: null,
        error: { message: `Expected one row, found ${projected.length}` },
      }
    }

    function written(changed: Array<Row>): Response {
      if (!returning) return { data: null, error: null }
      return { data: changed.map((row) => project(row, columns)), error: null }
    }

    const builder = {
      select(columnList = "*") {
        returning = operation !== "select"
        columns =
          columnList === "*"
            ? null
            : columnList.split(",").map((column) => column.trim())
        return builder
      },
      insert(row: Row | Array<Row>) {
        operation = "insert"
        values = row
        return builder
      },
      update(row: Row) {
        operation = "update"
        values = row
        return builder
      },
      delete() {
        operation = "delete"
        return builder
      },
      eq(column: string, value: unknown) {
        filters.push((row) => row[column] === value)
        return builder
      },
      in(column: string, list: Array<unknown>) {
        filters.push((row) => list.includes(row[column]))
        return builder
      },
      gte(column: string, value: string) {
        filters.push((row) => String(row[column]) >= value)
        return builder
      },
      lte(column: string, value: string) {
        filters.push((row) => String(row[column]) <= value)
        return builder
      },
      order(column: string, { ascending = true } = {}) {
        orderings.push({ column, ascending })
        return builder
      },
      /** Rows `from` to `to`, both inclusive and zero-based, as PostgREST. */
      range(from: number, to: number) {
        window = { from, to }
        return builder
      },
      single() {
        cardinality = "single"
        return builder
      },
      maybeSingle() {
        cardinality = "maybeSingle"
        return builder
      },
      overrideTypes() {
        return builder
      },
      then<T>(resolve: (response: Response) => T, reject?: (e: unknown) => T) {
        return Promise.resolve().then(execute).then(resolve, reject)
      },
    }

    return builder
  }

  function objectsIn(bucket: string): Set<string> {
    if (!buckets.has(bucket)) {
      buckets.set(bucket, new Set())
    }
    return buckets.get(bucket)!
  }

  /** Storage failures use the table name `storage:<bucket>`. */
  function storageFrom(bucket: string) {
    const failure = (operation: Operation) =>
      takeFailure(`storage:${bucket}`, operation)

    return {
      async upload(path: string) {
        const failed = failure("insert")
        if (failed) return { data: null, error: { message: failed.message } }
        objectsIn(bucket).add(path)
        return {
          data: { id: path, path, fullPath: `${bucket}/${path}` },
          error: null,
        }
      },
      async remove(paths: Array<string>) {
        const failed = failure("delete")
        if (failed) return { data: null, error: { message: failed.message } }
        for (const path of paths) objectsIn(bucket).delete(path)
        return { data: [], error: null }
      },
      async createSignedUrls(paths: Array<string>) {
        const failed = failure("select")
        if (failed) return { data: null, error: { message: failed.message } }
        return {
          data: paths.map((path) =>
            objectsIn(bucket).has(path)
              ? {
                  path,
                  signedUrl: `signed:${path}`,
                  signedURL: `signed:${path}`,
                  error: null,
                }
              : {
                  path,
                  signedUrl: null,
                  signedURL: null,
                  error: "Object not found",
                }
          ),
          error: null,
        }
      },
    }
  }

  return {
    /** Pass this where the app expects a Supabase client. */
    client: { from, storage: { from: storageFrom } },
    /** The object paths in a bucket, for assertions. */
    objects: (bucket: string) => [...objectsIn(bucket)],
    /** The current rows of a table, for assertions. */
    rows: (table: string) => structuredClone(rows(table)),
    row: (table: string, id: string) =>
      structuredClone(rows(table).find((row) => row.id === id)),
    /** Makes the next `operation` on `table` fail with `message`. */
    failNext(table: string, operation: Operation, message: string) {
      failures.push({ table, operation, message })
    },
  }
}

function project(row: Row, columns: Array<string> | null): Row {
  if (!columns) return { ...row }
  return Object.fromEntries(columns.map((column) => [column, row[column]]))
}

function sortRows(
  rows: Array<Row>,
  orderings: Array<{ column: string; ascending: boolean }>
): Array<Row> {
  if (orderings.length === 0) return rows
  return [...rows].sort((a, b) => {
    for (const { column, ascending } of orderings) {
      const order = String(a[column]).localeCompare(String(b[column]))
      if (order !== 0) return ascending ? order : -order
    }
    return 0
  })
}
