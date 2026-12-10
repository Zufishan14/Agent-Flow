import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { storeAppConfiguration, toggleConfiguration } from '@/lib/pipedream-util'

export const maxDuration = 60

/**
 * POST /api/integrations/[slug]/configure
 * Store or toggle action/trigger configuration
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      accountId,
      configurationType,
      configKey,
      configName,
      configData,
      isEnabled,
      configurationId,
    } = body

    // Validate required fields
    if (!accountId || !configurationType || !configKey) {
      return NextResponse.json(
        { error: 'accountId, configurationType, and configKey are required' },
        { status: 400 }
      )
    }

    if (!['action', 'trigger'].includes(configurationType)) {
      return NextResponse.json(
        { error: 'configurationType must be either "action" or "trigger"' },
        { status: 400 }
      )
    }

    // Await params in Next.js 15
    const { slug } = await params
    const appSlug = slug

    // Get the integration
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('id')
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

    let result

    // If configurationId is provided, just toggle the enable state
    if (configurationId) {
      result = await toggleConfiguration(
        supabase,
        configurationId,
        isEnabled ?? true
      )
    } else {
      // Store new configuration or update existing
      result = await storeAppConfiguration(
        supabase,
        integration.id,
        configurationType,
        configKey,
        configName || configKey,
        configData || {},
        isEnabled ?? true
      )
    }

    return NextResponse.json({ configuration: result })
  } catch (error: any) {
    console.error('[API] Error configuring integration:', error)
    return NextResponse.json(
      { error: 'Failed to configure integration', details: error.message },
      { status: 500 }
    )
  }
}
