"use client"

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { cache, CACHE_TTL } from '../cache'

/**
 * REAL FIX: Proper data fetching with React Query
 * This replaces manual useState + useEffect patterns
 */

interface UseApiOptions<T> {
  enabled?: boolean
  staleTime?: number
  cacheTime?: number
  onSuccess?: (data: T) => void
  onError?: (error: Error) => void
}

/**
 * Generic API hook with proper caching and error handling
 */
export function useApi<T>(
  key: string | string[],
  fetcher: () => Promise<T>,
  options?: UseApiOptions<T>
) {
  return useQuery({
    queryKey: Array.isArray(key) ? key : [key],
    queryFn: fetcher,
    staleTime: options?.staleTime ?? CACHE_TTL.MEDIUM,
    gcTime: options?.cacheTime ?? CACHE_TTL.LONG,
    enabled: options?.enabled ?? true,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  })
}

/**
 * User profile with proper caching
 */
export function useUserProfile() {
  return useApi(
    ['user', 'profile'],
    async () => {
      const { createClient } = await import('@/lib/supabase/client')
      const supabase = createClient()
      
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')
      
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('avatar_url, full_name, email')
        .eq('id', user.id)
        .single()
      
      if (error) throw error
      
      return {
        id: user.id,
        email: user.email!,
        avatar_url: profile?.avatar_url,
        full_name: profile?.full_name,
      }
    },
    {
      staleTime: CACHE_TTL.LONG, // 15 minutes
      cacheTime: CACHE_TTL.VERY_LONG, // 1 hour
    }
  )
}

/**
 * Integrations with proper caching
 */
export function useIntegrations() {
  return useApi(
    ['integrations'],
    async () => {
      const response = await fetch('/api/integrations')
      if (!response.ok) throw new Error('Failed to fetch integrations')
      const data = await response.json()
      return data.integrations
    },
    {
      staleTime: CACHE_TTL.MEDIUM,
    }
  )
}

/**
 * Chat history from Supabase (not localStorage)
 */
export function useChat(chatId: string | null) {
  return useApi(
    ['chat', chatId || 'none'],
    async () => {
      if (!chatId) return null
      
      const { createClient } = await import('@/lib/supabase/client')
      const supabase = createClient()
      
      const { data: chat, error } = await supabase
        .from('chats')
        .select('*, messages(*)')
        .eq('id', chatId)
        .order('created_at', { ascending: true, foreignTable: 'messages' })
        .single()
      
      if (error) throw error
      return chat
    },
    {
      enabled: !!chatId,
      staleTime: 0, // Always refetch - important for real-time chat
      refetchInterval: 2000, // Refetch every 2 seconds for real-time updates
    }
  )
}

/**
 * Mutation hook with automatic cache invalidation
 */
export function useApiMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options?: {
    onSuccess?: (data: TData, variables: TVariables) => void
    onError?: (error: Error, variables: TVariables) => void
    invalidateQueries?: string[][]
  }
) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn,
    onSuccess: (data, variables) => {
      // Invalidate related queries
      options?.invalidateQueries?.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey })
      })
      
      options?.onSuccess?.(data, variables)
    },
    onError: options?.onError,
  })
}

/**
 * Update integration mutation
 */
export function useUpdateIntegration() {
  return useApiMutation(
    async (data: { id: string; status: string; config?: any }) => {
      const response = await fetch(`/api/integrations/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      
      if (!response.ok) throw new Error('Failed to update integration')
      return response.json()
    },
    {
      invalidateQueries: [['integrations']],
    }
  )
}

/**
 * Send message mutation with optimistic update
 */
export function useSendMessage(chatId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (message: { content: string }) => {
      const response = await fetch(`/api/chats/${chatId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: message.content,
        }),
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to send message')
      }
      return response.json()
    },
    onMutate: async (newMessage: { content: string }) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ['chat', chatId] })
      
      const previousChat = queryClient.getQueryData(['chat', chatId])
      
      queryClient.setQueryData(['chat', chatId], (old: any) => {
        if (!old) return old
        return {
          ...old,
          messages: [
            ...old.messages,
            {
              id: `temp-${Date.now()}`,
              content: newMessage.content,
              role: 'user',
              created_at: new Date().toISOString(),
            },
          ],
        }
      })
      
      return { previousChat }
    },
    onError: (_err: Error, _variables: { content: string }) => {
      // On error, refetch the chat to get accurate state
      queryClient.invalidateQueries({ queryKey: ['chat', chatId] })
    },
    onSuccess: () => {
      // Invalidate to refetch with assistant's response
      queryClient.invalidateQueries({ queryKey: ['chat', chatId] })
    },
  })
}
