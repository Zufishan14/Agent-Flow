# Smart Prefetch Strategy 🧠

## Problem with Hover-Based Prefetching

❌ **Bad Approach:**
- Prefetch on every hover
- Wastes bandwidth
- Triggers unnecessary network requests
- Poor mobile experience (no hover!)

## ✅ Better Approaches

### 1. **Route-Based Automatic Prefetching**

```tsx
// In your dashboard layout
import { SmartPrefetchWrapper } from "@/components/dashboard/smart-prefetch-wrapper"

export default function DashboardLayout({ children }) {
  return (
    <SmartPrefetchWrapper>
      {/* Your layout */}
      {children}
    </SmartPrefetchWrapper>
  )
}
```

**How it works:**
- Automatically detects current route
- Prefetches related data intelligently
- Only prefetches once per session
- On `/dashboard` → prefetches chats
- On `/settings` → prefetches integrations
- On `/prompts` → prefetches templates

### 2. **Intersection Observer (Visibility-Based)**

```tsx
import { SmartSidebarItem } from "@/components/dashboard/smart-sidebar-item"

function Sidebar() {
  return (
    <nav>
      {/* No prefetch needed for always-visible items */}
      <SmartSidebarItem 
        href="/dashboard" 
        label="Dashboard" 
      />
      
      {/* Prefetch only when scrolled into view */}
      <SmartSidebarItem 
        href="/dashboard/settings/integrations"
        label="Integrations"
        prefetchType="integrations"
      />
      
      <SmartSidebarItem 
        href="/dashboard/prompts"
        label="Prompt Library"
        prefetchType="prompts"
      />
    </nav>
  )
}
```

**Benefits:**
- Prefetches when sidebar item is 10% visible
- Works on mobile (no hover needed)
- Fires only once per item
- Much less aggressive than hover

### 3. **Next.js Built-in Link Prefetching**

Next.js already prefetches routes automatically! Just use regular `<Link>`:

```tsx
<Link href="/dashboard">Dashboard</Link>
```

Next.js prefetches:
- When link enters viewport
- On `<Link>` with `prefetch={true}` (default in production)
- Route segments and components

## 🎯 Recommended Strategy

### For Sidebar Navigation

```tsx
"use client"

import { SmartSidebarItem } from "@/components/dashboard/smart-sidebar-item"
import { Settings, MessageSquare, Zap } from "lucide-react"

export function AppSidebar() {
  return (
    <aside className="w-64 border-r">
      <nav className="space-y-1 p-4">
        {/* Common routes - no prefetch needed (always visible) */}
        <SmartSidebarItem 
          href="/dashboard" 
          icon={<MessageSquare />}
          label="Chat" 
        />
        
        {/* Less common routes - prefetch when visible */}
        <SmartSidebarItem 
          href="/dashboard/settings/integrations"
          icon={<Zap />}
          label="Integrations"
          prefetchType="integrations"
        />
        
        <SmartSidebarItem 
          href="/dashboard/settings"
          icon={<Settings />}
          label="Settings"
        />
      </nav>
    </aside>
  )
}
```

### For Main Layout

```tsx
// app/dashboard/layout.tsx
import { SmartPrefetchWrapper } from "@/components/dashboard/smart-prefetch-wrapper"

export default function DashboardLayout({ children }) {
  return (
    <SmartPrefetchWrapper>
      <div className="flex h-screen">
        <AppSidebar />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </SmartPrefetchWrapper>
  )
}
```

## 📊 Performance Comparison

| Strategy | Network Requests | UX Quality | Mobile Support |
|----------|-----------------|------------|----------------|
| Hover prefetch | 🔴 High (every hover) | 🟢 Good | 🔴 None |
| Route-based | 🟢 Low (once per route) | 🟢 Good | 🟢 Perfect |
| Intersection Observer | 🟡 Medium (on scroll) | 🟢 Good | 🟢 Perfect |
| Next.js built-in | 🟢 Low (automatic) | 🟡 Okay | 🟢 Perfect |
| **Combined approach** | 🟢 **Optimal** | 🟢 **Excellent** | 🟢 **Perfect** |

## 🚀 Advanced: Predictive Prefetching

For even smarter prefetching based on user behavior patterns:

```tsx
// hooks/use-predictive-prefetch.ts
"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"

// Track navigation patterns
const navigationHistory: string[] = []

export function usePredictivePrefetch() {
  const pathname = usePathname()
  const queryClient = useQueryClient()

  useEffect(() => {
    navigationHistory.push(pathname || "")
    
    // Keep only last 10 routes
    if (navigationHistory.length > 10) {
      navigationHistory.shift()
    }

    // Predict next likely route based on patterns
    if (pathname === "/dashboard" && navigationHistory.includes("/dashboard/settings")) {
      // User often goes to settings after dashboard
      queryClient.prefetchQuery({
        queryKey: ["integrations", "connected"],
        queryFn: async () => {
          const response = await fetch("/api/integrations/list?entityId=default")
          return response.ok ? response.json() : []
        },
      })
    }
  }, [pathname, queryClient])
}
```

## 🎨 Best Practices Summary

1. ✅ **Use route-based prefetching** for automatic context-aware loading
2. ✅ **Use Intersection Observer** for sidebar items (especially on long sidebars)
3. ✅ **Rely on Next.js Link prefetching** for most navigation
4. ❌ **Avoid hover-based prefetching** for every item
5. ✅ **Only prefetch once** per data type per session
6. ✅ **Respect user bandwidth** - don't over-prefetch
7. ✅ **Test on mobile** - ensure prefetch works without hover

## 🔧 Configuration

Adjust prefetch aggressiveness in `lib/react-query-provider.tsx`:

```typescript
{
  staleTime: 5 * 60 * 1000,  // ⬆️ Increase to prefetch less often
  gcTime: 10 * 60 * 1000,    // ⬆️ Increase to keep cache longer
}
```

## 📱 Mobile-First Approach

Remember: **Mobile devices don't have hover!**

Always design prefetch strategies that work on:
- ✅ Touch devices
- ✅ Keyboard navigation
- ✅ Screen readers
- ✅ Low-bandwidth connections

Intersection Observer + Route-based prefetching = Perfect mobile experience! 🎉
