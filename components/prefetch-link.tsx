"use client"

import Link from "next/link"

/**
 * Simple Link wrapper for future enhancements
 * Prefetching is now handled by:
 * 1. useSmartPrefetch() - Route-based automatic prefetching
 * 2. useSidebarPrefetch() - Intersection Observer for visible items
 * 3. Next.js built-in Link prefetching
 */
export function PrefetchLink(props: React.ComponentProps<typeof Link>) {
  return <Link {...props} />
}
