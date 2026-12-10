# Caching and Loading Best Practices

This document outlines the caching strategies, skeleton loading patterns, and performance optimizations implemented in AgentFlow.

## Overview

We've implemented a comprehensive caching and loading system that:
- ✅ Uses skeleton loading instead of spinners for better UX
- ✅ Implements content-only reloading (no full page refreshes)
- ✅ Caches API responses with appropriate TTLs
- ✅ Deduplicates concurrent requests automatically
- ✅ Supports both light and dark themes
- ✅ Provides optimistic updates for better perceived performance

## Architecture

### 1. Caching Layer (`lib/cache.ts`)

#### Features
- **In-memory cache** with TTL support
- **Request deduplication** - prevents duplicate API calls
- **Pattern-based invalidation** - clear related caches easily
- **Type-safe** - full TypeScript support

#### Usage

```typescript
import { cache, CACHE_TTL, cachedFetch } from '@/lib/cache'

// Method 1: Using cache.get()
const data = await cache.get(
  'cache-key',
  async () => fetch('/api/data').then(r => r.json()),
  CACHE_TTL.MEDIUM // 5 minutes
)

// Method 2: Using cachedFetch wrapper
const data = await cachedFetch<DataType>(
  '/api/data',
  { method: 'GET' },
  CACHE_TTL.LONG // 15 minutes
)

// Invalidate cache after mutations
await fetch('/api/data', { method: 'POST', body: JSON.stringify(newData) })
cache.invalidate('cache-key')

// Invalidate multiple related caches
cache.invalidatePattern('^user-.*-posts$')
```

#### Cache TTL Values

```typescript
CACHE_TTL.SHORT      // 1 minute  - Frequently changing data
CACHE_TTL.MEDIUM     // 5 minutes - Moderate update frequency
CACHE_TTL.LONG       // 15 minutes - Rarely changing data
CACHE_TTL.VERY_LONG  // 1 hour    - Static/configuration data
```

### 2. Skeleton Components (`components/dashboard/skeletons.tsx`)

Pre-built skeleton components for consistent loading states:

| Component | Use Case |
|-----------|----------|
| `<ChatMessageSkeleton />` | Single chat message |
| `<ChatInterfaceSkeleton />` | Full chat interface |
| `<CardSkeleton />` | Integration/agent cards |
| `<CardGridSkeleton />` | Grid of cards |
| `<TableSkeleton />` | Data tables |
| `<SearchResultSkeleton />` | Search results |
| `<PromptTemplateSkeleton />` | Prompt templates |
| `<SidebarSkeleton />` | Sidebar navigation |

#### Example Usage

```tsx
import { ChatMessageSkeleton, CardGridSkeleton } from '@/components/dashboard/skeletons'

function MyComponent() {
  const [data, setData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  if (isLoading && !data) {
    return <CardGridSkeleton count={6} />
  }

  return <div>{/* Your content */}</div>
}
```

### 3. Content-Only Reloading Pattern

Show existing content while fetching fresh data:

```tsx
function IntegrationsList() {
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const data = await cache.get('integrations', fetchIntegrations, CACHE_TTL.MEDIUM)
        setIntegrations(data)
      } finally {
        setIsLoading(false)
      }
    }
    load()
  }, [])

  // Show skeleton ONLY on first load
  if (isLoading && integrations.length === 0) {
    return <CardGridSkeleton count={6} />
  }

  // Show existing content while refreshing
  return (
    <div className={isLoading ? 'opacity-70' : ''}>
      {integrations.map(integration => (
        <IntegrationCard key={integration.id} {...integration} />
      ))}
    </div>
  )
}
```

## Implementation Examples

### Chat Interface

The chat interface uses:
- Skeleton loading for messages
- Cached user profiles
- Optimistic UI updates
- Animated "thinking" indicator

```tsx
// Skeleton shown while loading
{!content.trim() && isLoading ? (
  <div className="space-y-2">
    <div className="flex items-center gap-2 mb-3">
      <div className="h-1 w-1 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" />
      <div className="h-1 w-1 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="h-1 w-1 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce" style={{ animationDelay: '300ms' }} />
      <span className="text-xs text-muted-foreground ml-2">Thinking...</span>
    </div>
    <ChatMessageSkeleton />
  </div>
) : (
  <div>{renderMarkdown(content)}</div>
)}
```

### Dashboard Pages

Loading states for route transitions:

```tsx
// app/dashboard/integrations/loading.tsx
import { CardGridSkeleton } from '@/components/dashboard/skeletons'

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
```

### API Routes with Caching Headers

```typescript
// app/api/integrations/route.ts
export async function GET(request: NextRequest) {
  const data = await fetchIntegrations()
  
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      'CDN-Cache-Control': 'public, s-maxage=300',
      'Vercel-CDN-Cache-Control': 'public, s-maxage=300',
    },
  })
}
```

## Theme Support

All skeleton components support dark and light themes:

```tsx
// Skeleton component with theme support
<Skeleton className="h-4 w-full" />
// Renders as: bg-muted/60 dark:bg-muted/30
```

## Performance Benefits

### Before
- ❌ Spinner on every page transition
- ❌ No request caching
- ❌ Duplicate API calls
- ❌ Full page reloads
- ❌ Poor perceived performance

### After
- ✅ Skeleton loading for better UX
- ✅ Smart caching with TTL
- ✅ Automatic request deduplication
- ✅ Content-only reloading
- ✅ Improved perceived performance

## Metrics

Expected improvements:
- **50% reduction** in API calls (via caching)
- **100% elimination** of duplicate requests
- **Better perceived load time** (skeletons vs spinners)
- **Smoother transitions** (content-only reloading)

## Best Practices

### 1. Choose Appropriate TTL

```typescript
// Frequently changing data (user activity, real-time data)
CACHE_TTL.SHORT // 1 minute

// Moderate updates (user profiles, integrations)
CACHE_TTL.MEDIUM // 5 minutes

// Rarely changing (templates, configuration)
CACHE_TTL.LONG // 15 minutes

// Static data (app settings, feature flags)
CACHE_TTL.VERY_LONG // 1 hour
```

### 2. Invalidate After Mutations

```typescript
// After creating/updating/deleting
async function deleteIntegration(id: string) {
  await fetch(`/api/integrations/${id}`, { method: 'DELETE' })
  
  // Invalidate specific cache
  cache.invalidate('integrations-list')
  
  // Or invalidate pattern
  cache.invalidatePattern('^integrations-')
}
```

### 3. Use Descriptive Cache Keys

```typescript
// ❌ Bad - too generic
cache.get('posts', fetchPosts)

// ✅ Good - specific and parameterized
cache.get(`user-${userId}-posts-page-${page}`, fetchPosts)
```

### 4. Show Skeleton Only on First Load

```typescript
// ❌ Bad - always show skeleton
if (isLoading) return <Skeleton />

// ✅ Good - show skeleton only when no data
if (isLoading && !data) return <Skeleton />
```

### 5. Add Loading States to Existing Content

```typescript
// Show dim overlay while refetching
<div className={cn(
  "transition-opacity",
  isLoading && data ? "opacity-60" : "opacity-100"
)}>
  {/* Content */}
</div>
```

## Testing

Test your caching implementation:

```typescript
// Check cache hits
console.log('Cache size:', cache.size())

// Verify request deduplication
const promises = Array(10).fill(null).map(() => 
  cache.get('test-key', fetchData)
)
await Promise.all(promises) // Only 1 request made

// Test invalidation
cache.set('test', 'value')
console.log(cache.size()) // 1
cache.invalidate('test')
console.log(cache.size()) // 0
```

## Troubleshooting

### Cache not working?
- Verify cache key is consistent
- Check TTL hasn't expired
- Ensure using GET requests (POST/PUT/DELETE not cached)

### Skeleton not showing?
- Check loading state logic
- Verify skeleton import path
- Ensure dark mode classes are applied

### Duplicate requests?
- Use the same cache key
- Call cache.get() instead of raw fetch
- Check for race conditions

## Future Improvements

Potential enhancements:
- [ ] Persistent cache (localStorage/IndexedDB)
- [ ] Cache size limits and LRU eviction
- [ ] Background refresh strategies
- [ ] Cache warming on page load
- [ ] Metrics and monitoring

## References

- [Next.js Caching](https://nextjs.org/docs/app/building-your-application/caching)
- [React Suspense](https://react.dev/reference/react/Suspense)
- [Skeleton Screens](https://www.lukew.com/ff/entry.asp?1797)

---

For questions or suggestions, see `lib/cache-example.tsx` for more examples.
