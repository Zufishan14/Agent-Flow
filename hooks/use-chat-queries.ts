"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getAllChats, saveChat, deleteChat, getChat, type Chat } from "@/lib/chat-storage"

// Query keys for consistent cache management
export const chatKeys = {
  all: ["chats"] as const,
  lists: () => [...chatKeys.all, "list"] as const,
  list: (filters?: string) => [...chatKeys.lists(), { filters }] as const,
  details: () => [...chatKeys.all, "detail"] as const,
  detail: (id: string) => [...chatKeys.details(), id] as const,
}

// Fetch all chats with caching
export function useChats() {
  return useQuery({
    queryKey: chatKeys.lists(),
    queryFn: () => getAllChats(),
    staleTime: 2 * 60 * 1000, // 2 minutes - chats update frequently
  })
}

// Fetch a single chat
export function useChat(chatId: string | null) {
  return useQuery({
    queryKey: chatKeys.detail(chatId || ""),
    queryFn: () => (chatId ? getChat(chatId) : null),
    enabled: !!chatId,
    staleTime: 60 * 1000, // 1 minute
  })
}

// Save/update chat with optimistic update
export function useSaveChat() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (chat: Chat) => {
      saveChat(chat)
      return Promise.resolve(chat)
    },
    onMutate: async (newChat) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: chatKeys.lists() })
      await queryClient.cancelQueries({ queryKey: chatKeys.detail(newChat.id) })

      // Snapshot previous values
      const previousChats = queryClient.getQueryData(chatKeys.lists())
      const previousChat = queryClient.getQueryData(chatKeys.detail(newChat.id))

      // Optimistically update cache
      queryClient.setQueryData(chatKeys.detail(newChat.id), newChat)
      queryClient.setQueryData(chatKeys.lists(), (old: Chat[] = []) => {
        const existingIndex = old.findIndex((c) => c.id === newChat.id)
        if (existingIndex >= 0) {
          const updated = [...old]
          updated[existingIndex] = newChat
          return updated
        }
        return [newChat, ...old]
      })

      return { previousChats, previousChat }
    },
    onError: (err, newChat, context) => {
      // Rollback on error
      if (context?.previousChats) {
        queryClient.setQueryData(chatKeys.lists(), context.previousChats)
      }
      if (context?.previousChat) {
        queryClient.setQueryData(chatKeys.detail(newChat.id), context.previousChat)
      }
    },
    // Removed onSettled to prevent infinite refetches
    // Optimistic updates handle the cache synchronization
  })
}

// Delete chat with optimistic update
export function useDeleteChat() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (chatId: string) => {
      deleteChat(chatId)
      return Promise.resolve(chatId)
    },
    onMutate: async (chatId) => {
      await queryClient.cancelQueries({ queryKey: chatKeys.lists() })

      const previousChats = queryClient.getQueryData(chatKeys.lists())

      // Optimistically remove from cache
      queryClient.setQueryData(chatKeys.lists(), (old: Chat[] = []) => 
        old.filter((c) => c.id !== chatId)
      )
      queryClient.removeQueries({ queryKey: chatKeys.detail(chatId) })

      return { previousChats }
    },
    onError: (err, chatId, context) => {
      if (context?.previousChats) {
        queryClient.setQueryData(chatKeys.lists(), context.previousChats)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: chatKeys.lists() })
    },
  })
}

// Prefetch a chat (call before navigation)
export function usePrefetchChat() {
  const queryClient = useQueryClient()

  return (chatId: string) => {
    queryClient.prefetchQuery({
      queryKey: chatKeys.detail(chatId),
      queryFn: () => getChat(chatId),
      staleTime: 60 * 1000,
    })
  }
}
