"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { DashboardLayout } from "@/components/dashboard/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, ArrowLeft, Zap, Play, CheckCircle2, XCircle, RefreshCw } from "lucide-react"
import { toastSuccess, toastError } from "@/lib/toast"
import { cn } from "@/lib/utils"

interface Action {
  key: string
  name: string
  description: string
  config: {
    id: string
    is_enabled: boolean
  } | null
}

interface Trigger {
  key: string
  name: string
  description: string
  config: {
    id: string
    is_enabled: boolean
  } | null
}

export default function IntegrationConfigurePage() {
  const params = useParams()
  const router = useRouter()
  const slug = params?.slug as string
  const accountId = params?.accountId as string

  const [loading, setLoading] = useState(true)
  const [integration, setIntegration] = useState<any>(null)
  const [actions, setActions] = useState<Action[]>([])
  const [triggers, setTriggers] = useState<Trigger[]>([])
  const [togglingItems, setTogglingItems] = useState<Set<string>>(new Set())
  const [syncing, setSyncing] = useState(false)
  const [togglingAll, setTogglingAll] = useState(false)

  useEffect(() => {
    if (slug && accountId) {
      loadIntegrationDetails()
    }
  }, [slug, accountId])

  const loadIntegrationDetails = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/integrations/${slug}?accountId=${accountId}`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch integration details')
      }

      const data = await response.json()
      setIntegration(data.integration)
      setActions(data.actions || [])
      setTriggers(data.triggers || [])
    } catch (error: any) {
      console.error('Error loading integration:', error)
      toastError('', error.message || 'Failed to load integration details')
    } finally {
      setLoading(false)
    }
  }

  const syncActions = async () => {
    setSyncing(true)
    try {
      const response = await fetch(`/api/integrations/${slug}/sync?accountId=${accountId}`, {
        method: 'POST',
      })

      if (!response.ok) {
        throw new Error('Failed to sync actions and triggers')
      }

      const result = await response.json()
      toastSuccess('Sync Complete', `Synced ${result.synced.actions} actions and ${result.synced.triggers} triggers`)
      
      // Reload the page to show updated configurations
      await loadIntegrationDetails()
    } catch (error: any) {
      console.error('Error syncing:', error)
      toastError('Sync Failed', error.message || 'Failed to sync actions and triggers')
    } finally {
      setSyncing(false)
    }
  }

  const toggleItem = async (
    type: 'action' | 'trigger',
    item: Action | Trigger,
    isEnabled: boolean
  ) => {
    const itemKey = `${type}:${item.key}`
    
    // Store the previous state for potential rollback BEFORE updating
    let previousState: Action | Trigger | null = null
    if (type === 'action') {
      const currentAction = actions.find(a => a.key === item.key)
      previousState = currentAction ? { ...currentAction } : null
    } else {
      const currentTrigger = triggers.find(t => t.key === item.key)
      previousState = currentTrigger ? { ...currentTrigger } : null
    }
    
    // OPTIMISTIC UPDATE: Update UI immediately before API call
    if (type === 'action') {
      setActions(prev =>
        prev.map(a =>
          a.key === item.key
            ? {
                ...a,
                config: a.config
                  ? { ...a.config, is_enabled: isEnabled }
                  : { id: '', is_enabled: isEnabled }
              }
            : a
        )
      )
    } else {
      setTriggers(prev =>
        prev.map(t =>
          t.key === item.key
            ? {
                ...t,
                config: t.config
                  ? { ...t.config, is_enabled: isEnabled }
                  : { id: '', is_enabled: isEnabled }
              }
            : t
        )
      )
    }

    // Show loading state (but UI is already updated)
    setTogglingItems(prev => new Set(prev).add(itemKey))

    try {
      const response = await fetch(`/api/integrations/${slug}/configure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId,
          configurationType: type,
          configKey: item.key,
          configName: item.name,
          configData: item,
          isEnabled,
          configurationId: item.config?.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to update configuration')
      }

      const { configuration } = await response.json()

      // Update with server response (in case it differs from optimistic update)
      if (type === 'action') {
        setActions(prev =>
          prev.map(a =>
            a.key === item.key
              ? { ...a, config: configuration }
              : a
          )
        )
      } else {
        setTriggers(prev =>
          prev.map(t =>
            t.key === item.key
              ? { ...t, config: configuration }
              : t
          )
        )
      }

      // Silent success - UI already shows the change
      // Only show toast if there's a delay or issue
    } catch (error: any) {
      console.error('Error toggling item:', error)
      
      // ROLLBACK: Revert to previous state on error
      if (previousState) {
        if (type === 'action') {
          setActions(prev =>
            prev.map(a =>
              a.key === item.key
                ? previousState as Action
                : a
            )
          )
        } else {
          setTriggers(prev =>
            prev.map(t =>
              t.key === item.key
                ? previousState as Trigger
                : t
            )
          )
        }
      }
      
      toastError('', error.message || 'Failed to update configuration. Changes have been reverted.')
    } finally {
      setTogglingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(itemKey)
        return newSet
      })
    }
  }

  // Toggle all items at once
  const toggleAllItems = async (
    type: 'action' | 'trigger',
    isEnabled: boolean
  ) => {
    const currentItems = type === 'action' ? actions : triggers
    
    if (currentItems.length === 0) {
      return
    }

    setTogglingAll(true)

    // Store previous states for rollback
    const previousStates = new Map<string, Action | Trigger>()
    currentItems.forEach(item => {
      previousStates.set(item.key, type === 'action' ? { ...item } : { ...item })
    })

    // OPTIMISTIC UPDATE: Update all items immediately
    if (type === 'action') {
      setActions(prev =>
        prev.map(a => ({
          ...a,
          config: a.config
            ? { ...a.config, is_enabled: isEnabled }
            : { id: '', is_enabled: isEnabled }
        }))
      )
    } else {
      setTriggers(prev =>
        prev.map(t => ({
          ...t,
          config: t.config
            ? { ...t.config, is_enabled: isEnabled }
            : { id: '', is_enabled: isEnabled }
        }))
      )
    }

    // Mark all items as toggling
    const allItemKeys = currentItems.map(item => `${type}:${item.key}`)
    setTogglingItems(prev => {
      const newSet = new Set(prev)
      allItemKeys.forEach(key => newSet.add(key))
      return newSet
    })

    // Bulk update in background
    try {
      const promises = currentItems.map(item =>
        fetch(`/api/integrations/${slug}/configure`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId,
            configurationType: type,
            configKey: item.key,
            configName: item.name,
            configData: item,
            isEnabled,
            configurationId: item.config?.id,
          }),
        })
      )

      const responses = await Promise.allSettled(promises)
      const failedItems: string[] = []
      
      // Process all responses and extract JSON
      const responsePromises = responses.map((result, index) => {
        if (result.status === 'rejected') {
          failedItems.push(currentItems[index].key)
          return null
        }
        
        if (!result.value.ok) {
          failedItems.push(currentItems[index].key)
          return null
        }
        
        return result.value.json().then((data: any) => ({
          ...data,
          itemKey: currentItems[index].key
        })).catch(() => {
          failedItems.push(currentItems[index].key)
          return null
        })
      })

      const successfulResponses = (await Promise.all(responsePromises)).filter((r): r is any => r !== null)

      if (failedItems.length > 0) {
        // Rollback failed items
        if (type === 'action') {
          setActions(prev =>
            prev.map(a =>
              failedItems.includes(a.key) && previousStates.has(a.key)
                ? previousStates.get(a.key) as Action
                : a
            )
          )
        } else {
          setTriggers(prev =>
            prev.map(t =>
              failedItems.includes(t.key) && previousStates.has(t.key)
                ? previousStates.get(t.key) as Trigger
                : t
            )
          )
        }

        toastError('', `${failedItems.length} of ${currentItems.length} items failed to update`)
      }

      // Update successful items with server responses
      if (successfulResponses.length > 0) {
        if (type === 'action') {
          setActions(prev =>
            prev.map(a => {
              const response = successfulResponses.find(
                (res: any) => res.itemKey === a.key
              )
              return response?.configuration ? { ...a, config: response.configuration } : a
            })
          )
        } else {
          setTriggers(prev =>
            prev.map(t => {
              const response = successfulResponses.find(
                (res: any) => res.itemKey === t.key
              )
              return response?.configuration ? { ...t, config: response.configuration } : t
            })
          )
        }
      }
    } catch (error: any) {
      console.error('Error toggling all items:', error)
      
      // Rollback all items
      if (type === 'action') {
        setActions(prev =>
          prev.map(a =>
            previousStates.has(a.key)
              ? previousStates.get(a.key) as Action
              : a
          )
        )
      } else {
        setTriggers(prev =>
          prev.map(t =>
            previousStates.has(t.key)
              ? previousStates.get(t.key) as Trigger
              : t
          )
        )
      }
      
      toastError('', 'Failed to update configurations. Changes have been reverted.')
    } finally {
      setTogglingAll(false)
      setTogglingItems(prev => {
        const newSet = new Set(prev)
        allItemKeys.forEach(key => newSet.delete(key))
        return newSet
      })
    }
  }

  if (loading) {
    return (
      <DashboardLayout pageTitle="Configure Integration">
        <div className="p-6 space-y-6">
          {/* Header Skeleton */}
          <div className="flex items-center gap-4">
            <Skeleton className="h-9 w-20" />
            <div className="flex-1">
              <Skeleton className="h-8 w-64 mb-2" />
              <Skeleton className="h-4 w-96" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>

          {/* Stats Cards Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-12 mb-2" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-12 mb-2" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          </div>

          {/* Tabs Skeleton */}
          <Tabs defaultValue="actions" className="w-full">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="actions" disabled>
                <Play className="w-4 h-4 mr-2" />
                Actions
              </TabsTrigger>
              <TabsTrigger value="triggers" disabled>
                <Zap className="w-4 h-4 mr-2" />
                Triggers
              </TabsTrigger>
            </TabsList>

            <TabsContent value="actions" className="mt-6">
              {/* Select All Skeleton */}
              <Card className="mb-2 bg-transparent border-0 shadow-none">
                <CardHeader className="py-2">
                  <div className="flex items-center justify-between">
                    <div></div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-6 w-11" />
                    </div>
                  </div>
                </CardHeader>
              </Card>

              {/* Action Cards Skeleton */}
              <div className="grid grid-cols-1 gap-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Skeleton className="h-5 w-48" />
                            <Skeleton className="h-5 w-16" />
                          </div>
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-4 w-3/4 mt-2" />
                        </div>
                        <Skeleton className="h-6 w-11" />
                      </div>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </DashboardLayout>
    )
  }

  if (!integration) {
    return (
      <DashboardLayout pageTitle="Configure Integration">
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
          <XCircle className="w-12 h-12 text-destructive" />
          <p className="text-lg font-medium">Integration not found</p>
          <Button onClick={() => router.push('/dashboard/integrations')}>
            Back to Integrations
          </Button>
        </div>
      </DashboardLayout>
    )
  }

  const appName = integration.app_name || slug
  const enabledActionsCount = actions.filter(a => a.config?.is_enabled).length
  const enabledTriggersCount = triggers.filter(t => t.config?.is_enabled).length

  return (
    <DashboardLayout pageTitle={`Configure ${appName}`}>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/dashboard/integrations')}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold">{appName} Configuration</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Enable or disable actions and triggers for this integration
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={syncActions}
              disabled={syncing}
            >
              <RefreshCw className={cn("w-4 h-4 mr-2", syncing && "animate-spin")} />
              {syncing ? 'Syncing...' : 'Sync Actions'}
            </Button>
            <Badge variant="secondary" className="flex items-center gap-2">
              <CheckCircle2 className="w-3 h-3 text-green-500" />
              Connected
            </Badge>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Available Actions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{actions.length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {enabledActionsCount} enabled
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Available Triggers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{triggers.length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {enabledTriggersCount} enabled
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Account ID
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-sm font-mono truncate">{accountId}</div>
            </CardContent>
          </Card>
        </div>

        {/* Actions & Triggers Tabs */}
        <Tabs defaultValue="actions" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="actions" className="flex items-center gap-2">
              <Play className="w-4 h-4" />
              Actions ({actions.length})
            </TabsTrigger>
            <TabsTrigger value="triggers" className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Triggers ({triggers.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="actions" className="mt-6">
            {actions.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Play className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-4">No actions available for this app</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={syncActions}
                    disabled={syncing}
                  >
                    <RefreshCw className={cn("w-4 h-4 mr-2", syncing && "animate-spin")} />
                    {syncing ? 'Syncing...' : 'Sync Actions'}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {actions.length > 0 && (
                  <Card className="mb-2 bg-transparent border-0 shadow-none">
                    <CardHeader className="py-2">
                      <div className="flex items-center justify-between">
                        <div></div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">Select All</span>
                          <Switch
                            checked={actions.length > 0 && actions.every(a => a.config?.is_enabled)}
                            onCheckedChange={(checked) => toggleAllItems('action', checked)}
                            disabled={togglingAll || actions.length === 0}
                          />
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                )}
                <div className="grid grid-cols-1 gap-4">
                  {actions.map((action) => {
                    const isEnabled = action.config?.is_enabled ?? false
                    const isToggling = togglingItems.has(`action:${action.key}`)

                    return (
                      <Card key={action.key} className={cn(
                        "transition-all",
                        isEnabled && "border-primary/50 bg-primary/5"
                      )}>
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base flex items-center gap-2">
                                {action.name}
                                {isEnabled && (
                                  <Badge variant="default" className="text-xs">Enabled</Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="mt-2">
                                {action.description || 'No description available'}
                              </CardDescription>
                            </div>
                            <Switch
                              checked={isEnabled}
                              onCheckedChange={(checked) => toggleItem('action', action, checked)}
                              disabled={isToggling || togglingAll}
                            />
                          </div>
                        </CardHeader>
                      </Card>
                    )
                  })}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="triggers" className="mt-6">
            {triggers.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Zap className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-4">No triggers available for this app</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={syncActions}
                    disabled={syncing}
                  >
                    <RefreshCw className={cn("w-4 h-4 mr-2", syncing && "animate-spin")} />
                    {syncing ? 'Syncing...' : 'Sync Triggers'}
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {triggers.length > 0 && (
                  <Card className="mb-2 bg-transparent border-0 shadow-none">
                    <CardHeader className="py-2">
                      <div className="flex items-center justify-between">
                        <div></div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">Select All</span>
                          <Switch
                            checked={triggers.length > 0 && triggers.every(t => t.config?.is_enabled)}
                            onCheckedChange={(checked) => toggleAllItems('trigger', checked)}
                            disabled={togglingAll || triggers.length === 0}
                          />
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                )}
                <div className="grid grid-cols-1 gap-4">
                  {triggers.map((trigger) => {
                    const isEnabled = trigger.config?.is_enabled ?? false
                    const isToggling = togglingItems.has(`trigger:${trigger.key}`)

                    return (
                      <Card key={trigger.key} className={cn(
                        "transition-all",
                        isEnabled && "border-primary/50 bg-primary/5"
                      )}>
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base flex items-center gap-2">
                                {trigger.name}
                                {isEnabled && (
                                  <Badge variant="default" className="text-xs">Enabled</Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="mt-2">
                                {trigger.description || 'No description available'}
                              </CardDescription>
                            </div>
                            <Switch
                              checked={isEnabled}
                              onCheckedChange={(checked) => toggleItem('trigger', trigger, checked)}
                              disabled={isToggling || togglingAll}
                            />
                          </div>
                        </CardHeader>
                      </Card>
                    )
                  })}
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}
