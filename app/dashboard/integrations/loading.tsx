import { CardGridSkeleton } from "@/components/dashboard/skeletons"

export default function Loading() {
  return (
    <div className="container max-w-6xl py-8">
      <div className="mb-8">
        <div className="h-8 w-48 bg-muted/60 dark:bg-muted/30 animate-pulse rounded-md mb-2" />
        <div className="h-4 w-96 bg-muted/60 dark:bg-muted/30 animate-pulse rounded-md" />
      </div>
      <CardGridSkeleton count={9} />
    </div>
  )
}
