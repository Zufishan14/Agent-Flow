"use client"

import { useSmartPrefetch } from "@/hooks/use-route-prefetch"

/**
 * Wrapper component that enables smart prefetching based on current route
 * Add this to your dashboard layout to automatically prefetch data
 */
export function SmartPrefetchWrapper({ children }: { children: React.ReactNode }) {
  useSmartPrefetch()
  return <>{children}</>
}
