import { cn } from "@/lib/utils"

export function Section({
  className,
  containerClassName,
  children,
  ...props
}: React.ComponentProps<"section"> & { containerClassName?: string }) {
  return (
    <section
      className={cn("scroll-mt-20 py-20 md:py-32", className)}
      {...props}
    >
      <div
        className={cn(
          "mx-auto w-full max-w-7xl px-5 sm:px-8",
          containerClassName
        )}
      >
        {children}
      </div>
    </section>
  )
}

export function SectionTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "max-w-[18ch] text-4xl leading-[1.05] font-semibold tracking-tight text-balance md:text-6xl",
        className
      )}
      {...props}
    />
  )
}

export function SectionText({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "max-w-[52ch] text-lg leading-relaxed text-pretty text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}
