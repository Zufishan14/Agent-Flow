# React Query Implementation Guide

This guide shows how to use the new React Query hooks to make AgentFlow blazingly fast with intelligent caching and prefetching.

## 🚀 Quick Start

### Chat Operations

```tsx
"use client"

import { useChats, useSaveChat, useDeleteChat, usePrefetchChat } from "@/hooks/use-chat-queries"

function ChatList() {
  const { data: chats, isLoading, error } = useChats()
  const saveChat = useSaveChat()
  const deleteChat = useDeleteChat()
  const prefetchChat = usePrefetchChat()

  // Optimistically save chat
  const handleSave = (chat: Chat) => {
    saveChat.mutate(chat, {
      onSuccess: () => toast.success("Chat saved!"),
      onError: () => toast.error("Failed to save chat"),
    })
  }

  // Optimistically delete
  const handleDelete = (chatId: string) => {
    deleteChat.mutate(chatId)
  }

  // Prefetch on hover for instant navigation
  return (
    <div>
      {chats?.map((chat) => (
        <div 
          key={chat.id}
          onMouseEnter={() => prefetchChat(chat.id)}
        >
          {chat.title}
        </div>
      ))}
    </div>
  )
}
```

### Integration Operations

```tsx
"use client"

import { useConnectedIntegrations, useConnectIntegration, useDisconnectIntegration } from "@/hooks/use-integration-queries"

function IntegrationsList() {
  const { data: integrations, isLoading } = useConnectedIntegrations("user-123")
  const connect = useConnectIntegration()
  const disconnect = useDisconnectIntegration()

  const handleConnect = (appName: string) => {
    connect.mutate({ appName, entityId: "user-123" })
  }

  const handleDisconnect = (connectionId: string) => {
    disconnect.mutate({ connectionId }) // Optimistic update!
  }

  if (isLoading) return <Skeleton />

  return (
    <div>
      {integrations?.map((integration) => (
        <IntegrationCard key={integration.id} {...integration} />
      ))}
    </div>
  )
}
```

### Prompt Templates

```tsx
"use client"

import { usePromptTemplates, useCreatePrompt, useUpdatePrompt, useDeletePrompt } from "@/hooks/use-prompt-queries"

function PromptLibrary() {
  const { data: templates, isLoading } = usePromptTemplates()
  const createPrompt = useCreatePrompt()
  const updatePrompt = useUpdatePrompt()
  const deletePrompt = useDeletePrompt()

  const handleCreate = (template: Omit<PromptTemplate, "id">) => {
    createPrompt.mutate(template, {
      onSuccess: () => toast.success("Template created!"),
    })
  }

  // All operations use optimistic updates for instant feedback
  return <TemplateGrid templates={templates} onCreate={handleCreate} />
}
```

### Prefetching on Navigation

```tsx
import { PrefetchLink } from "@/components/prefetch-link"

function Navigation() {
  return (
    <nav>
      {/* Prefetch chats when hovering over link */}
      <PrefetchLink href="/dashboard" prefetchData="chats">
        Dashboard
      </PrefetchLink>

      {/* Prefetch integrations */}
      <PrefetchLink href="/dashboard/settings/integrations" prefetchData="integrations">
        Integrations
      </PrefetchLink>

      {/* Prefetch prompts */}
      <PrefetchLink href="/dashboard/prompts" prefetchData="prompts">
        Prompts
      </PrefetchLink>

      {/* Prefetch everything */}
      <PrefetchLink href="/dashboard/overview" prefetchData="all">
        Overview
      </PrefetchLink>
    </nav>
  )
}
```

## 🎯 Key Benefits

### 1. **Optimistic Updates**
All mutations (save, delete, update) update the UI immediately before the server responds. If the operation fails, it automatically rolls back.

### 2. **Intelligent Caching**
- **Chats**: Cached for 2 minutes (frequent updates)
- **Integrations**: Cached for 3 minutes (moderate updates)
- **Prompts**: Cached for 5 minutes (rare updates)

### 3. **Automatic Refetching**
- Refetches on window focus (always fresh data)
- Refetches on network reconnection
- Doesn't refetch on component remount if data is fresh

### 4. **Prefetching**
- Hover over links → instant data
- Navigate to pages → zero loading state
- Background cache warming

### 5. **DevTools**
Press the React Query DevTools button (bottom-left in dev) to:
- Inspect cache state
- See query timings
- Debug stale data
- Monitor network requests

## 📦 Configuration

Current settings in `lib/react-query-provider.tsx`:

```typescript
{
  staleTime: 5 * 60 * 1000,        // 5 minutes - data stays fresh
  gcTime: 10 * 60 * 1000,          // 10 minutes - cache cleanup
  retry: 1,                         // Retry failed requests once
  refetchOnWindowFocus: true,       // Fresh data on tab switch
  refetchOnMount: false,            // Don't refetch if data is fresh
  refetchOnReconnect: true,         // Refetch after offline
}
```

## 🔄 Migration Guide

### Before (Without React Query)

```tsx
function ChatList() {
  const [chats, setChats] = useState<Chat[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const data = getAllChats()
    setChats(data)
    setLoading(false)
  }, [])

  const handleDelete = (id: string) => {
    deleteChat(id)
    setChats(chats.filter(c => c.id !== id)) // Manual state sync
  }

  if (loading) return <Spinner />
  return <div>{/* ... */}</div>
}
```

### After (With React Query)

```tsx
function ChatList() {
  const { data: chats, isLoading } = useChats()
  const deleteChat = useDeleteChat()

  const handleDelete = (id: string) => {
    deleteChat.mutate(id) // Automatic optimistic update + cache sync
  }

  if (isLoading) return <Spinner />
  return <div>{/* ... */}</div>
}
```

## 🎨 Best Practices

### 1. Use Optimistic Updates for Instant UX

```tsx
const updateChat = useSaveChat()

updateChat.mutate(chat, {
  onMutate: () => {
    // UI updates instantly
    toast.info("Saving...")
  },
  onSuccess: () => {
    toast.success("Saved!")
  },
  onError: () => {
    // Automatically rolls back
    toast.error("Failed to save")
  },
})
```

### 2. Prefetch Before Navigation

```tsx
const router = useRouter()
const prefetchChat = usePrefetchChat()

const handleNavigate = (chatId: string) => {
  prefetchChat(chatId) // Start loading data
  setTimeout(() => router.push(`/chat/${chatId}`), 100) // Navigate after prefetch starts
}
```

### 3. Use Loading States Wisely

```tsx
const { data, isLoading, isFetching, isRefetching } = useChats()

// isLoading: First time loading (show skeleton)
// isFetching: Any fetch (including background)
// isRefetching: Refetching existing data (show subtle indicator)

if (isLoading) return <Skeleton />
return (
  <div>
    {isFetching && <RefreshIndicator />}
    {data?.map(...)}
  </div>
)
```

### 4. Handle Errors Gracefully

```tsx
const { data, error, isError } = useChats()

if (isError) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  )
}
```

## 🚨 Common Pitfalls

### ❌ Don't: Mix localStorage and React Query without invalidation
```tsx
// BAD
const handleSave = (chat: Chat) => {
  saveChat(chat) // Direct localStorage write
  // React Query cache is now stale!
}
```

### ✅ Do: Use the mutation hooks
```tsx
// GOOD
const saveChat = useSaveChat()
saveChat.mutate(chat) // Automatically syncs cache
```

### ❌ Don't: Fetch data in useEffect
```tsx
// BAD - no caching, no background refetch, no optimistic updates
useEffect(() => {
  fetchData().then(setData)
}, [])
```

### ✅ Do: Use the query hooks
```tsx
// GOOD - automatic caching, refetching, and more
const { data } = useChats()
```

## 📊 Performance Metrics

Expected improvements with React Query:

- **Navigation speed**: 50-80% faster (instant with prefetch)
- **UI responsiveness**: Immediate feedback with optimistic updates
- **Network requests**: 30-50% reduction (intelligent caching)
- **Bundle size**: +15KB gzipped (React Query)

## 🔧 Advanced: Custom Hooks

Create domain-specific hooks:

```tsx
// hooks/use-active-chat.ts
export function useActiveChat() {
  const params = useParams()
  const chatId = params.chatId as string
  const { data: chat, isLoading } = useChat(chatId)
  
  return { chat, isLoading, chatId }
}
```

## 🎓 Learn More

- [TanStack Query Docs](https://tanstack.com/query/latest)
- [React Query DevTools](https://tanstack.com/query/latest/docs/react/devtools)
- [Optimistic Updates Guide](https://tanstack.com/query/latest/docs/react/guides/optimistic-updates)
