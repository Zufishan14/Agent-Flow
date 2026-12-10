"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

// Query keys
export const promptKeys = {
  all: ["prompts"] as const,
  lists: () => [...promptKeys.all, "list"] as const,
  templates: () => [...promptKeys.all, "templates"] as const,
  folders: () => [...promptKeys.all, "folders"] as const,
  detail: (id: string) => [...promptKeys.all, "detail", id] as const,
}

interface PromptTemplate {
  id: string
  title: string
  content: string
  category?: string
  variables?: string[]
  [key: string]: any
}

interface PromptFolder {
  id: string
  name: string
  promptCount?: number
}

// Fetch all prompt templates
export function usePromptTemplates() {
  return useQuery({
    queryKey: promptKeys.templates(),
    queryFn: async () => {
      const response = await fetch("/api/prompts/templates")
      if (!response.ok) throw new Error("Failed to fetch templates")
      return response.json() as Promise<PromptTemplate[]>
    },
    staleTime: 5 * 60 * 1000, // 5 minutes - templates rarely change
    gcTime: 15 * 60 * 1000,
  })
}

// Fetch prompt folders
export function usePromptFolders() {
  return useQuery({
    queryKey: promptKeys.folders(),
    queryFn: async () => {
      const response = await fetch("/api/prompts/folders")
      if (!response.ok) throw new Error("Failed to fetch folders")
      return response.json() as Promise<PromptFolder[]>
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  })
}

// Create prompt template
export function useCreatePrompt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (template: Omit<PromptTemplate, "id">) => {
      const response = await fetch("/api/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template),
      })
      if (!response.ok) throw new Error("Failed to create prompt")
      return response.json() as Promise<PromptTemplate>
    },
    onSuccess: (newTemplate) => {
      // Optimistically add to cache
      queryClient.setQueryData(promptKeys.templates(), (old: PromptTemplate[] = []) => [
        newTemplate,
        ...old,
      ])
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: promptKeys.templates() })
    },
  })
}

// Update prompt template
export function useUpdatePrompt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (template: PromptTemplate) => {
      const response = await fetch(`/api/prompts/${template.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(template),
      })
      if (!response.ok) throw new Error("Failed to update prompt")
      return response.json() as Promise<PromptTemplate>
    },
    onMutate: async (updatedTemplate) => {
      await queryClient.cancelQueries({ queryKey: promptKeys.templates() })
      
      const previousTemplates = queryClient.getQueryData(promptKeys.templates())
      
      // Optimistically update
      queryClient.setQueryData(promptKeys.templates(), (old: PromptTemplate[] = []) =>
        old.map((t) => (t.id === updatedTemplate.id ? updatedTemplate : t))
      )
      
      return { previousTemplates }
    },
    onError: (err, variables, context) => {
      if (context?.previousTemplates) {
        queryClient.setQueryData(promptKeys.templates(), context.previousTemplates)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: promptKeys.templates() })
    },
  })
}

// Delete prompt template
export function useDeletePrompt() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (promptId: string) => {
      const response = await fetch(`/api/prompts/${promptId}`, {
        method: "DELETE",
      })
      if (!response.ok) throw new Error("Failed to delete prompt")
      return promptId
    },
    onMutate: async (promptId) => {
      await queryClient.cancelQueries({ queryKey: promptKeys.templates() })
      
      const previousTemplates = queryClient.getQueryData(promptKeys.templates())
      
      // Optimistically remove
      queryClient.setQueryData(promptKeys.templates(), (old: PromptTemplate[] = []) =>
        old.filter((t) => t.id !== promptId)
      )
      
      return { previousTemplates }
    },
    onError: (err, variables, context) => {
      if (context?.previousTemplates) {
        queryClient.setQueryData(promptKeys.templates(), context.previousTemplates)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: promptKeys.templates() })
    },
  })
}

// Prefetch prompt templates (call on navigation or hover)
export function usePrefetchPrompts() {
  const queryClient = useQueryClient()

  return () => {
    queryClient.prefetchQuery({
      queryKey: promptKeys.templates(),
      queryFn: async () => {
        const response = await fetch("/api/prompts/templates")
        if (!response.ok) throw new Error("Failed to fetch templates")
        return response.json()
      },
      staleTime: 5 * 60 * 1000,
    })

    queryClient.prefetchQuery({
      queryKey: promptKeys.folders(),
      queryFn: async () => {
        const response = await fetch("/api/prompts/folders")
        if (!response.ok) throw new Error("Failed to fetch folders")
        return response.json()
      },
      staleTime: 5 * 60 * 1000,
    })
  }
}
