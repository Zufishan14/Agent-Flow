"use client"

import { useEffect, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { usePathname } from "next/navigation"
import { chatKeys } from "./use-chat-queries"
import { integrationKeys } from "./use-integration-queries"
import { promptKeys } from "./use-prompt-queries"

/**
 * Intelligent prefetch strategy:
 * - Prefetch based on current route context
 * - Uses Intersection Observer for visible sidebar items
 * - Debounced to prevent excessive prefetching
 */
export function useSmartPrefetch() {
  const queryClient = useQueryClient()
  const pathname = usePathname()
  const prefetchedRoutes = useRef(new Set<string>())

  useEffect(() => {
    // Prefetch related data based on current route
    const prefetchForRoute = async () => {
      // Dashboard routes - always prefetch chats (user will likely interact)
      if (pathname?.includes("/dashboard") && !prefetchedRoutes.current.has("chats")) {
        const { getAllChats } = await import("@/lib/chat-storage")
        queryClient.prefetchQuery({
          queryKey: chatKeys.lists(),
          queryFn: getAllChats,
          staleTime: 2 * 60 * 1000,
        })
        prefetchedRoutes.current.add("chats")
      }

      // Settings routes - prefetch integrations when near settings
      if (pathname?.includes("/settings") && !prefetchedRoutes.current.has("integrations")) {
        queryClient.prefetchQuery({
          queryKey: integrationKeys.connected(),
          queryFn: async () => {
            const response = await fetch("/api/integrations/list?entityId=default")
            return response.ok ? response.json() : []
          },
          staleTime: 3 * 60 * 1000,
        })
        prefetchedRoutes.current.add("integrations")
      }

      // Prompt library routes
      if (pathname?.includes("/prompt") && !prefetchedRoutes.current.has("prompts")) {
        queryClient.prefetchQuery({
          queryKey: promptKeys.templates(),
          queryFn: async () => {
            const response = await fetch("/api/prompts/templates")
            return response.ok ? response.json() : []
          },
          staleTime: 5 * 60 * 1000,
        })
        prefetchedRoutes.current.add("prompts")
      }
    }

    prefetchForRoute()
  }, [pathname, queryClient])
}

/**
 * Prefetch data when sidebar items become visible
 * Much better than hover - only prefetches what user can see
 */
export function useSidebarPrefetch(ref: React.RefObject<HTMLElement>, dataType: string) {
  const queryClient = useQueryClient()
  const hasPreloaded = useRef(false)

  useEffect(() => {
    if (!ref.current || hasPreloaded.current) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasPreloaded.current) {
            hasPreloaded.current = true

            // Prefetch based on type
            switch (dataType) {
              case "integrations":
                queryClient.prefetchQuery({
                  queryKey: integrationKeys.connected(),
                  queryFn: async () => {
                    const response = await fetch("/api/integrations/list?entityId=default")
                    return response.ok ? response.json() : []
                  },
                })
                break
              case "prompts":
                queryClient.prefetchQuery({
                  queryKey: promptKeys.templates(),
                  queryFn: async () => {
                    const response = await fetch("/api/prompts/templates")
                    return response.ok ? response.json() : []
                  },
                })
                break
            }
          }
        })
      },
      { threshold: 0.1 } // Trigger when 10% visible
    )

    observer.observe(ref.current)

    return () => observer.disconnect()
  }, [ref, dataType, queryClient])
}

/**
 * Prefetch on route change (Next.js Link prefetching integration)
 * This hooks into Next.js's built-in prefetching
 */
export function useLinkPrefetch() {
  const queryClient = useQueryClient()

  return {
    onPrefetch: (route: string) => {
      // Map routes to data requirements
      if (route.includes("/dashboard")) {
        queryClient.prefetchQuery({
          queryKey: chatKeys.lists(),
          queryFn: async () => {
            const { getAllChats } = await import("@/lib/chat-storage")
            return getAllChats()
          },
        })
      }

      if (route.includes("/integrations")) {
        queryClient.prefetchQuery({
          queryKey: integrationKeys.connected(),
          queryFn: async () => {
            const response = await fetch("/api/integrations/list?entityId=default")
            return response.ok ? response.json() : []
          },
        })
      }

      if (route.includes("/prompt")) {
        queryClient.prefetchQuery({
          queryKey: promptKeys.templates(),
          queryFn: async () => {
            const response = await fetch("/api/prompts/templates")
            return response.ok ? response.json() : []
          },
        })
      }
    },
  }
}
