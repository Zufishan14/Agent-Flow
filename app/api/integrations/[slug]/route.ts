import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchActionsForApp, fetchTriggersForApp } from '@/lib/pipedream-util'

export const maxDuration = 60

/**
 * GET /api/integrations/[slug]?accountId=xxx
 * Fetch actions and triggers for a specific app integration
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const accountId = searchParams.get('accountId')

    if (!accountId) {
      return NextResponse.json(
        { error: 'accountId query parameter is required' },
        { status: 400 }
      )
    }

    // Await params in Next.js 15
    const { slug } = await params
    const appSlug = slug

    // Get the integration from Supabase
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('app_id', appSlug)
      .eq('account_id', accountId)
      .single()

    if (integrationError || !integration) {
      return NextResponse.json(
        { error: 'Integration not found' },
        { status: 404 }
      )
    }

    // Fetch actions and triggers from Pipedream (uses backend SDK)
    const [actions, triggers] = await Promise.all([
      fetchActionsForApp(appSlug),
      fetchTriggersForApp(appSlug),
    ])

    // Get existing configurations from Supabase
    const { data: configurations } = await supabase
      .from('app_configurations')
      .select('*')
      .eq('integration_id', integration.id)

    // Map configurations for easy lookup
    const configMap = new Map()
    configurations?.forEach((config: any) => {
      const key = `${config.configuration_type}:${config.config_key}`
      configMap.set(key, config)
    })

    // Add configuration status to actions and triggers
    const actionsWithConfig = actions.map((action) => ({
      ...action,
      config: configMap.get(`action:${action.key}`) || null,
    }))

    const triggersWithConfig = triggers.map((trigger) => ({
      ...trigger,
      config: configMap.get(`trigger:${trigger.key}`) || null,
    }))

    return NextResponse.json({
      integration,
      actions: actionsWithConfig,
      triggers: triggersWithConfig,
    })
  } catch (error: any) {
    console.error('[API] Error fetching integration details:', error)
    return NextResponse.json(
      { error: 'Failed to fetch integration details', details: error.message },
      { status: 500 }
    )
  }
}
