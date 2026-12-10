'use client'

import { useState, useEffect } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toastSuccess, toastError } from '@/lib/toast'

interface AppConfig {
  app_id: string
  app_name: string
  account_id: string
  integration_id: string
  actions: Array<{
    id: string
    key: string
    name: string
    description: string
    type: 'action'
    config_data: any
  }>
  triggers: Array<{
    id: string
    key: string
    name: string
    description: string
    type: 'trigger'
    config_data: any
  }>
}

interface AppsCommandDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAppSelect?: (app: AppConfig) => void
  externalUserId?: string
  trigger?: React.ReactNode
}

export function AppsCommandDialog({
  open,
  onOpenChange,
  onAppSelect,
  externalUserId = 'default',
  trigger
}: AppsCommandDialogProps) {
  const [apps, setApps] = useState<AppConfig[]>([])
  const [loading, setLoading] = useState(false)
  const [enabledApps, setEnabledApps] = useState<Set<string>>(() => {
    // Load enabled apps from localStorage on mount
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('agentflow_enabled_apps')
      if (stored) {
        try {
          return new Set(JSON.parse(stored))
        } catch (e) {
          return new Set()
        }
      }
    }
    return new Set()
  })

  useEffect(() => {
    if (open) {
      loadApps()
    }
  }, [open])
  
  // Save enabled apps to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('agentflow_enabled_apps', JSON.stringify(Array.from(enabledApps)))
      console.log('[AppsDialog] Saved enabled apps to localStorage:', Array.from(enabledApps))
    }
  }, [enabledApps])

  const loadApps = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/workflows/components')
      if (!response.ok) throw new Error('Failed to load apps')
      
      const data = await response.json()
      setApps(data.apps || [])
      console.log('[AppsDialog] Loaded apps:', data.apps)
    } catch (error: any) {
      console.error('[AppsDialog] Error loading apps:', error)
      toastError('Error', error.message || 'Failed to load apps')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleApp = (app: AppConfig, enabled: boolean) => {
    console.log(`[AppsDialog] ${enabled ? 'Enabling' : 'Disabling'} app:`, app.app_name)
    
    const newEnabled = new Set(enabledApps)
    if (enabled) {
      newEnabled.add(app.app_id)
      toastSuccess('App Enabled', `Agent can now use ${app.app_name} (${app.actions.length} actions, ${app.triggers.length} triggers)`)
      if (onAppSelect) {
        onAppSelect(app)
      }
    } else {
      newEnabled.delete(app.app_id)
      toastSuccess('App Disabled', `${app.app_name} access removed`)
    }
    
    setEnabledApps(newEnabled)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {trigger && <PopoverTrigger asChild>{trigger}</PopoverTrigger>}
      <PopoverContent 
        className="w-[280px] p-3" 
        align="start"
        side="top"
        sideOffset={8}
      >
        <div className="text-[13px] font-semibold mb-3">Apps</div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
          </div>
        ) : apps.length === 0 ? (
          <div className="py-6 text-center text-[13px] text-muted-foreground">
            No apps connected
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
            {apps.map((app) => {
              const isEnabled = enabledApps.has(app.app_id)
              return (
                <div
                  key={app.app_id}
                  className="flex items-center justify-between py-2 px-2 rounded hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded flex items-center justify-center bg-muted border border-border flex-shrink-0">
                      <img
                        src={`/integrations/${app.app_id}.png`}
                        alt={app.app_name}
                        className="w-4 h-4 object-contain"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                          target.nextElementSibling?.classList.remove('hidden')
                        }}
                      />
                      <span className="hidden text-xs font-semibold text-muted-foreground">
                        {app.app_name[0].toUpperCase()}
                      </span>
                    </div>
                    <span className="text-[13px]">{app.app_name}</span>
                  </div>
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={(checked) => handleToggleApp(app, checked)}
                  />
                </div>
              )
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
