'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  ChevronDown,
  ChevronRight,
  Zap,
  Play,
  Search,
  AlertCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ComponentLibraryProps {
  onDragStart?: (component: any) => void
}

export function ComponentLibrary({ onDragStart }: ComponentLibraryProps) {
  const [apps, setApps] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedApps, setExpandedApps] = useState<Set<string>>(new Set())

  useEffect(() => {
    loadComponents()
  }, [])

  const loadComponents = async () => {
    try {
      const response = await fetch('/api/workflows/components')
      if (!response.ok) {
        throw new Error('Failed to load components')
      }
      const data = await response.json()
      
      console.log('[ComponentLibrary] API Response:', data)
      console.log('[ComponentLibrary] Apps:', data.apps)
      
      if (data.apps && data.apps.length > 0) {
        setApps(data.apps)
        console.log('[ComponentLibrary] Loaded apps:', data.apps.length)
        data.apps.forEach((app: any) => {
          console.log(`  - ${app.app_name}: ${app.actions.length} actions, ${app.triggers.length} triggers`)
        })
        // Auto-expand first app
        setExpandedApps(new Set([data.apps[0].app_id]))
      } else {
        console.log('[ComponentLibrary] No apps found')
        setError(data.message || 'No components available')
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const toggleApp = (appId: string) => {
    setExpandedApps(prev => {
      const newSet = new Set(prev)
      if (newSet.has(appId)) {
        newSet.delete(appId)
      } else {
        newSet.add(appId)
      }
      return newSet
    })
  }

  const handleDragStart = (event: React.DragEvent, component: any) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(component))
    event.dataTransfer.effectAllowed = 'move'
    
    if (onDragStart) {
      onDragStart(component)
    }
  }

  const filteredApps = apps.filter(app => {
    if (!searchQuery) return true
    
    const query = searchQuery.toLowerCase()
    return (
      app.app_name.toLowerCase().includes(query) ||
      app.actions.some((a: any) => 
        a.name.toLowerCase().includes(query) || 
        a.description.toLowerCase().includes(query)
      ) ||
      app.triggers.some((t: any) => 
        t.name.toLowerCase().includes(query) || 
        t.description.toLowerCase().includes(query)
      )
    )
  })

  if (loading) {
    return (
      <div className="p-4 text-center text-sm text-muted-foreground">
        Loading components...
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 space-y-3">
        <div className="flex items-start gap-2 text-sm text-muted-foreground">
          <AlertCircle className="w-4 h-4 mt-0.5 text-yellow-600" />
          <p>{error}</p>
        </div>
        {error.includes('No active integrations') && (
          <Button 
            size="sm" 
            variant="outline" 
            className="w-full"
            onClick={() => window.location.href = '/dashboard/integrations'}
          >
            Connect Apps
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="p-4 border-b">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search components..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* App List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {filteredApps.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8">
            No components found
          </div>
        ) : (
          filteredApps.map(app => {
            const isExpanded = expandedApps.has(app.app_id)
            const totalComponents = app.actions.length + app.triggers.length

            return (
              <div key={app.app_id} className="space-y-1">
                {/* App Header */}
                <button
                  onClick={() => toggleApp(app.app_id)}
                  className="w-full flex items-center justify-between p-3 hover:bg-muted rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    )}
                    <span className="font-medium text-sm">{app.app_name}</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {totalComponents}
                  </Badge>
                </button>

                {/* App Components */}
                {isExpanded && (
                  <div className="pl-6 space-y-1">
                    {/* Triggers */}
                    {app.triggers.length > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 px-2 py-1">
                          <Zap className="w-3 h-3 text-yellow-600" />
                          <span className="text-xs font-medium text-muted-foreground">
                            Triggers ({app.triggers.length})
                          </span>
                        </div>
                        {app.triggers.map((trigger: any) => (
                          <Card
                            key={trigger.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, {
                              ...trigger,
                              componentType: 'trigger',
                            })}
                            className={cn(
                              "cursor-grab active:cursor-grabbing transition-all hover:shadow-md hover:border-yellow-400",
                              "border-l-4 border-l-yellow-400"
                            )}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start gap-2">
                                <Zap className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">
                                    {trigger.name}
                                  </p>
                                  {trigger.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                      {trigger.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}

                    {/* Actions */}
                    {app.actions.length > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 px-2 py-1">
                          <Play className="w-3 h-3 text-blue-600" />
                          <span className="text-xs font-medium text-muted-foreground">
                            Actions ({app.actions.length})
                          </span>
                        </div>
                        {app.actions.map((action: any) => (
                          <Card
                            key={action.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, {
                              ...action,
                              componentType: 'action',
                            })}
                            className={cn(
                              "cursor-grab active:cursor-grabbing transition-all hover:shadow-md hover:border-blue-400",
                              "border-l-4 border-l-blue-400"
                            )}
                          >
                            <CardContent className="p-3">
                              <div className="flex items-start gap-2">
                                <Play className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">
                                    {action.name}
                                  </p>
                                  {action.description && (
                                    <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                      {action.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Footer Info */}
      {apps.length > 0 && (
        <div className="p-4 border-t bg-muted/30">
          <p className="text-xs text-muted-foreground text-center">
            Drag components onto the canvas to build your workflow
          </p>
        </div>
      )}
    </div>
  )
}
