import type { CSSProperties } from "react"

import { formatEuros } from "@/components/page-status/landing-page/lib/sample-data"
import { cn } from "@/lib/utils"

export type NoteTone = "green" | "marigold" | "sky" | "rose"

const TONES: Record<NoteTone, string> = {
  green: "bg-note-green text-note-green-ink [--line:var(--note-green-line)]",
  marigold: "bg-note-marigold text-note-ink [--line:var(--note-marigold-line)]",
  sky: "bg-note-sky text-note-ink [--line:var(--note-sky-line)]",
  rose: "bg-note-rose text-note-ink [--line:var(--note-rose-line)]",
}

/** The banknote pattern. Fills its parent, drawn in the parent's `--line`. */
export function Engraving({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={cn(
        "engraving pointer-events-none absolute inset-0 size-full text-(--line)",
        className
      )}
    >
      <use href="/landing/guilloche.svg#lines" width="100%" height="100%" />
    </svg>
  )
}

export function NoteTile({
  tone,
  className,
  children,
}: {
  tone: NoteTone
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("relative overflow-hidden", TONES[tone], className)}>
      <Engraving />
      {children}
    </div>
  )
}

export type NoteSegment = {
  id: string
  label: string
  amount: number
  tone: NoteTone
}

type MoneyNoteProps = {
  segments: Array<NoteSegment>
  /** What the full width stands for. The rest of the note is cut away. */
  total: number
  /** Reveal the cuts once, when the page loads. */
  cutOnLoad?: boolean
  className?: string
}

/**
 * One account drawn as a banknote. Every segment is the same full-size note in
 * its own color, clipped to its share, so the engraving runs on across the cuts:
 * the money is divided, not moved. Runs sideways on wide screens and downward on
 * phones (see `.money-note` in globals.css).
 */
export function MoneyNote({
  segments,
  total,
  cutOnLoad = false,
  className,
}: MoneyNoteProps) {
  const share = (amount: number) => (amount / total) * 100
  const starts = segments.map((_, index) =>
    share(segments.slice(0, index).reduce((sum, s) => sum + s.amount, 0))
  )
  const end = share(segments.reduce((sum, s) => sum + s.amount, 0))

  return (
    <div
      className={cn("money-note", cutOnLoad && "money-note-cut", className)}
      style={{ "--end": `${100 - end}%` } as CSSProperties}
    >
      {segments.map((segment, index) => (
        <div
          key={segment.id}
          aria-hidden
          className={cn("money-note-layer", TONES[segment.tone])}
          style={
            { "--start": `${starts[index]}%`, "--i": index } as CSSProperties
          }
        >
          <Engraving />
        </div>
      ))}
      <dl>
        {segments.map((segment, index) => {
          const size = share(segment.amount)
          return (
            <div
              key={segment.id}
              className={cn(
                "money-note-label",
                segment.tone === "green"
                  ? "text-note-green-ink"
                  : "text-note-ink",
                size < 9 && "sr-only"
              )}
              style={
                {
                  "--start": `${starts[index]}%`,
                  "--size": `${size}%`,
                } as CSSProperties
              }
            >
              <dt>{segment.label}</dt>
              <dd className="tabular-nums">{formatEuros(segment.amount)}</dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
