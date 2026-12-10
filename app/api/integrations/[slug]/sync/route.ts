import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchActionsForApp, fetchTriggersForApp, storeAppConfiguration } from '@/lib/pipedream-util'

export const maxDuration = 60

/**
 * POST /api/integrations/[slug]/sync?accountId=xxx
 * Manually sync actions and triggers for an existing integration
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

    if (integration.status !== 'active') {
      return NextResponse.json(
        { error: 'Integration is not active' },
        { status: 400 }
      )
    }

    console.log(`[Sync] 🔄 Syncing actions/triggers for ${integration.app_name}...`)

    // Fetch actions and triggers from Pipedream
    const [actions, triggers] = await Promise.all([
      fetchActionsForApp(appSlug),
      fetchTriggersForApp(appSlug),
    ])

    console.log(`[Sync] Found ${actions.length} actions, ${triggers.length} triggers`)

    let storedActions = 0
    let storedTriggers = 0
    const errors: string[] = []

    // Store all actions (disabled by default)
    for (const action of actions) {
      try {
        await storeAppConfiguration(
          supabase,
          integration.id,
          'action',
          action.key,
          action.name || action.key,
          action,
          false // Disabled by default
        )
        storedActions++
      } catch (err: any) {
        console.error(`[Sync] Error storing action ${action.key}:`, err)
        errors.push(`action:${action.key}`)
      }
    }

    // Store all triggers (disabled by default)
    for (const trigger of triggers) {
      try {
        await storeAppConfiguration(
          supabase,
          integration.id,
          'trigger',
          trigger.key,
          trigger.name || trigger.key,
          trigger,
          false // Disabled by default
        )
        storedTriggers++
      } catch (err: any) {
        console.error(`[Sync] Error storing trigger ${trigger.key}:`, err)
        errors.push(`trigger:${trigger.key}`)
      }
    }

    console.log(`[Sync] ✅ Stored ${storedActions}/${actions.length} actions and ${storedTriggers}/${triggers.length} triggers`)

    return NextResponse.json({
      success: true,
      synced: {
        actions: storedActions,
        triggers: storedTriggers,
      },
      total: {
        actions: actions.length,
        triggers: triggers.length,
      },
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error('[Sync] Error syncing integration:', error)
    return NextResponse.json(
      { error: 'Failed to sync integration', details: error.message },
      { status: 500 }
    )
  }
}
