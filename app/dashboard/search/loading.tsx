import { SearchResultSkeleton } from "@/components/dashboard/skeletons"

export default function Loading() {
  return (
    <div className="container max-w-4xl py-8">
      <div className="mb-8">
        <div className="h-12 w-full bg-muted/60 dark:bg-muted/30 animate-pulse rounded-lg" />
      </div>
      <div className="space-y-0">
        <SearchResultSkeleton />
        <SearchResultSkeleton />
        <SearchResultSkeleton />
        <SearchResultSkeleton />
        <SearchResultSkeleton />
      </div>
    </div>
  )
}
