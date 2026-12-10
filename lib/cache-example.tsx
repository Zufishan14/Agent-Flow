/**
 * Example of using the caching utilities
 * This file demonstrates best practices for implementing
 * content-only reloading and caching in components
 */

"use client"

import { useState, useEffect } from "react"
import { cache, CACHE_TTL, cachedFetch } from "./cache"
import { CardSkeleton } from "@/components/dashboard/skeletons"

/**
 * Example 1: Using cache.get directly for manual control
 */
export function IntegrationsListExample() {
  const [integrations, setIntegrations] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadIntegrations = async () => {
      try {
        const data = await cache.get(
          'integrations-list',
          async () => {
            const response = await fetch('/api/integrations')
            if (!response.ok) throw new Error('Failed to fetch')
            const json = await response.json()
            return json.integrations
          },
          CACHE_TTL.MEDIUM // Cache for 5 minutes
        )
        setIntegrations(data)
      } catch (error) {
        console.error('Failed to load integrations:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadIntegrations()
  }, [])

  // Show skeleton only on first load
  if (isLoading && integrations.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    )
  }

  // Content-only reload: show existing content while fetching new data
  return (
    <div className="space-y-4">
      {integrations.map((integration) => (
        <div key={integration.id} className="p-4 border rounded-lg">
          <h3>{integration.app_name}</h3>
          <p>{integration.status}</p>
        </div>
      ))}
    </div>
  )
}

/**
 * Example 2: Using cachedFetch wrapper
 */
export function UserProfileExample() {
  const [profile, setProfile] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadProfile = async () => {
      try {
        // cachedFetch automatically handles caching for GET requests
        const data = await cachedFetch<any>(
          '/api/user/profile',
          undefined,
          CACHE_TTL.LONG // Cache for 15 minutes
        )
        setProfile(data)
      } catch (error) {
        console.error('Failed to load profile:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadProfile()
  }, [])

  if (isLoading && !profile) {
    return <div className="h-20 w-full bg-muted/60 animate-pulse rounded-lg" />
  }

  return (
    <div className="p-4 border rounded-lg">
      <h3>{profile?.name}</h3>
      <p>{profile?.email}</p>
    </div>
  )
}

/**
 * Example 3: Invalidating cache on mutation
 */
export function IntegrationActionsExample({ integrationId }: { integrationId: string }) {
  const handleDisconnect = async () => {
    try {
      await fetch(`/api/integrations/${integrationId}`, {
        method: 'DELETE',
      })
      
      // Invalidate the cache after mutation
      cache.invalidate('integrations-list')
      
      // Or invalidate all related caches using pattern
      cache.invalidatePattern('^integrations-')
      
    } catch (error) {
      console.error('Failed to disconnect:', error)
    }
  }

  return (
    <button onClick={handleDisconnect} className="px-4 py-2 bg-red-600 text-white rounded">
      Disconnect
    </button>
  )
}

/**
 * Example 4: Request deduplication
 * Multiple components calling the same endpoint won't duplicate requests
 */
export function DeduplicationExample() {
  const [data1, setData1] = useState(null)
  const [data2, setData2] = useState(null)

  useEffect(() => {
    // Both calls use the same cache key, so only one request is made
    const load = async () => {
      const promise1 = cache.get('shared-data', async () => {
        console.log('Fetching shared data...') // This only logs once
        const response = await fetch('/api/shared-data')
        return response.json()
      })

      const promise2 = cache.get('shared-data', async () => {
        console.log('This never logs - request is deduplicated')
        const response = await fetch('/api/shared-data')
        return response.json()
      })

      const [result1, result2] = await Promise.all([promise1, promise2])
      setData1(result1)
      setData2(result2)
    }

    load()
  }, [])

  return (
    <div>
      <p>Data 1: {JSON.stringify(data1)}</p>
      <p>Data 2: {JSON.stringify(data2)}</p>
    </div>
  )
}

/**
 * Best Practices:
 * 
 * 1. Use appropriate TTL values:
 *    - CACHE_TTL.SHORT (1min): Frequently changing data
 *    - CACHE_TTL.MEDIUM (5min): Moderate update frequency
 *    - CACHE_TTL.LONG (15min): Rarely changing data
 *    - CACHE_TTL.VERY_LONG (1hr): Static/configuration data
 * 
 * 2. Show skeleton on first load, content on subsequent loads
 * 
 * 3. Invalidate cache after mutations (POST/PUT/DELETE)
 * 
 * 4. Use descriptive cache keys that include parameters:
 *    - Good: `users-${userId}-posts`
 *    - Bad: `posts`
 * 
 * 5. Use pattern invalidation for related data:
 *    - `cache.invalidatePattern('^users-123-')`
 * 
 * 6. Let the cache handle request deduplication automatically
 */
