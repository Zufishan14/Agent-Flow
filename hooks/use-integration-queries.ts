"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

// Query keys
export const integrationKeys = {
  all: ["integrations"] as const,
  lists: () => [...integrationKeys.all, "list"] as const,
  connected: () => [...integrationKeys.all, "connected"] as const,
  detail: (appName: string) => [...integrationKeys.all, "detail", appName] as const,
}

interface Integration {
  id: string
  appName: string
  connectionStatus: string
  [key: string]: any
}

// Fetch connected integrations
export function useConnectedIntegrations(entityId?: string) {
  return useQuery({
    queryKey: integrationKeys.connected(),
    queryFn: async () => {
      const response = await fetch(`/api/integrations/list?entityId=${entityId || "default"}`)
      if (!response.ok) throw new Error("Failed to fetch integrations")
      return response.json() as Promise<Integration[]>
    },
    enabled: !!entityId,
    staleTime: 3 * 60 * 1000, // 3 minutes - integrations don't change often
    gcTime: 10 * 60 * 1000, // Keep cached for 10 minutes
  })
}

// Connect to an integration
export function useConnectIntegration() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ appName, entityId }: { appName: string; entityId: string }) => {
      const response = await fetch("/api/integrations/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appName, entityId }),
      })
      if (!response.ok) throw new Error("Failed to connect integration")
      return response.json()
    },
    onSuccess: () => {
      // Invalidate and refetch integrations list
      queryClient.invalidateQueries({ queryKey: integrationKeys.connected() })
    },
  })
}

// Disconnect an integration
export function useDisconnectIntegration() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ connectionId }: { connectionId: string }) => {
      const response = await fetch("/api/integrations/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId }),
      })
      if (!response.ok) throw new Error("Failed to disconnect integration")
      return response.json()
    },
    onMutate: async ({ connectionId }) => {
      // Optimistically remove from cache
      await queryClient.cancelQueries({ queryKey: integrationKeys.connected() })
      
      const previousIntegrations = queryClient.getQueryData(integrationKeys.connected())
      
      queryClient.setQueryData(integrationKeys.connected(), (old: Integration[] = []) =>
        old.filter((i) => i.id !== connectionId)
      )
      
      return { previousIntegrations }
    },
    onError: (err, variables, context) => {
      if (context?.previousIntegrations) {
        queryClient.setQueryData(integrationKeys.connected(), context.previousIntegrations)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: integrationKeys.connected() })
    },
  })
}

// Prefetch integrations (call on hover or route prefetch)
export function usePrefetchIntegrations() {
  const queryClient = useQueryClient()

  return (entityId: string) => {
    queryClient.prefetchQuery({
      queryKey: integrationKeys.connected(),
      queryFn: async () => {
        const response = await fetch(`/api/integrations/list?entityId=${entityId}`)
        if (!response.ok) throw new Error("Failed to fetch integrations")
        return response.json()
      },
      staleTime: 3 * 60 * 1000,
    })
  }
}
