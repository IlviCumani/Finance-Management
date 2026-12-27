import {
  AddGridCardSkeleton,
  GridLoadingLayout,
  SavingGoalCardSkeleton,
  TotalBudgetCardSkeleton,
} from "@/components/page-status/loading/grid-loading-layout"

export default function SavingsLoading() {
  return (
    <GridLoadingLayout
      headerTitleClassName="w-36"
      headerDescriptionClassName="w-72"
      headerActionCount={1}
      cardCount={3}
      cardSkeleton={SavingGoalCardSkeleton}
      trailingCard={AddGridCardSkeleton}
      beforeGrid={<TotalBudgetCardSkeleton />}
    />
  )
}
