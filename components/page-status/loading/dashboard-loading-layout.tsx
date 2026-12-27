import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"

export type DashboardLoadingLayoutProps = {
  className?: string
  contentClassName?: string
  showPageHeader?: boolean
  showHeaderDescription?: boolean
}

function PageHeaderSkeleton({ showDescription }: { showDescription: boolean }) {
  return (
    <header className="border-b bg-secondary/50 py-4">
      <div className="mx-auto flex items-center justify-between gap-4 px-4 max-sm:flex-col max-sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-36" />
            {showDescription ? (
              <Skeleton className="h-4 w-72 max-w-full" />
            ) : null}
          </div>
        </div>
      </div>
    </header>
  )
}

function InformationCardSkeleton() {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 rounded-lg border bg-card p-4 shadow-sm">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="size-8 rounded-md" />
      <Skeleton className="h-8 w-32" />
      <Skeleton className="col-span-2 h-px w-full" />
      <Skeleton className="col-span-2 h-4 w-40" />
      <Skeleton className="col-span-2 h-4 w-56" />
    </div>
  )
}

function ChartCardSkeleton({
  className,
  chartHeight = 300,
  showFooter = false,
}: {
  className?: string
  chartHeight?: number
  showFooter?: boolean
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </CardHeader>
      <CardContent className="pl-0">
        <Skeleton className="w-full" style={{ height: chartHeight }} />
      </CardContent>
      {showFooter ? (
        <CardFooter className="mt-auto items-center justify-between border-t">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-24" />
        </CardFooter>
      ) : null}
    </Card>
  )
}

function ListCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </CardHeader>
      <CardContent className="space-y-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="space-y-2">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-10" />
            </div>
            <Skeleton className="h-1.5 w-full" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function DashboardLoadingLayout({
  className,
  contentClassName,
  showPageHeader = true,
  showHeaderDescription = true,
}: DashboardLoadingLayoutProps) {
  return (
    <div className={cn("flex h-full flex-col", className)}>
      {showPageHeader ? (
        <PageHeaderSkeleton showDescription={showHeaderDescription} />
      ) : null}
      <div className={cn("flex-1 p-4", contentClassName)}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <InformationCardSkeleton key={index} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ChartCardSkeleton
              className="lg:col-span-2"
              chartHeight={320}
              showFooter
            />
            <ChartCardSkeleton chartHeight={320} showFooter />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <ListCardSkeleton />
            <ListCardSkeleton />
            <ListCardSkeleton rows={3} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <ChartCardSkeleton className="lg:col-span-2" chartHeight={320} />
            <ListCardSkeleton rows={3} />
          </div>
        </div>
      </div>
    </div>
  )
}
