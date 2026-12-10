import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 60

/**
 * GET /api/workflows/components
 * Fetch all enabled actions and triggers for the user's active integrations
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's active integrations
    const { data: integrations, error: integrationsError } = await supabase
      .from('integrations')
      .select('id, app_id, app_name, account_id')
      .eq('user_id', user.id)
      .eq('status', 'active')

    if (integrationsError) {
      throw integrationsError
    }

    if (!integrations || integrations.length === 0) {
      return NextResponse.json({
        apps: [],
        message: 'No active integrations found. Please connect apps first.',
      })
    }

    // Get all enabled configurations for these integrations
    const integrationIds = integrations.map(i => i.id)
    const { data: configurations, error: configurationsError } = await supabase
      .from('app_configurations')
      .select('*')
      .in('integration_id', integrationIds)
      .eq('is_enabled', true)

    if (configurationsError) {
      throw configurationsError
    }

    // Group by app
    const appComponents: Record<string, any> = {}

    integrations.forEach(integration => {
      const appConfigs = (configurations || []).filter(
        c => c.integration_id === integration.id
      )

      const actions = appConfigs
        .filter(c => c.configuration_type === 'action')
        .map(c => ({
          id: c.id,
          key: c.config_key,
          name: c.config_name,
          description: c.config_data?.description || '',
          type: 'action',
          app_id: integration.app_id,
          app_name: integration.app_name,
          account_id: integration.account_id,
          integration_id: integration.id,
          config_data: c.config_data,
        }))

      const triggers = appConfigs
        .filter(c => c.configuration_type === 'trigger')
        .map(c => ({
          id: c.id,
          key: c.config_key,
          name: c.config_name,
          description: c.config_data?.description || '',
          type: 'trigger',
          app_id: integration.app_id,
          app_name: integration.app_name,
          account_id: integration.account_id,
          integration_id: integration.id,
          config_data: c.config_data,
        }))

      if (!appComponents[integration.app_id]) {
        appComponents[integration.app_id] = {
          app_id: integration.app_id,
          app_name: integration.app_name,
          account_id: integration.account_id,
          integration_id: integration.id,
          actions: [],
          triggers: [],
        }
      }

      appComponents[integration.app_id].actions.push(...actions)
      appComponents[integration.app_id].triggers.push(...triggers)
    })

    return NextResponse.json({
      apps: Object.values(appComponents),
      total: {
        apps: Object.keys(appComponents).length,
        actions: configurations?.filter(c => c.configuration_type === 'action' && c.is_enabled).length || 0,
        triggers: configurations?.filter(c => c.configuration_type === 'trigger' && c.is_enabled).length || 0,
      },
    })
  } catch (error: any) {
    console.error('[API] Error fetching workflow components:', error)
    return NextResponse.json(
      { error: 'Failed to fetch workflow components', details: error.message },
      { status: 500 }
    )
  }
}
