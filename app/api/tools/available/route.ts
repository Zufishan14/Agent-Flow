import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPipedreamTools } from '@/lib/pipedream-tools'

export const maxDuration = 60

/**
 * GET /api/tools/available
 * Get all available Pipedream tools for the user's enabled apps
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's enabled app integrations
    const { data: integrations } = await supabase
      .from('integrations')
      .select('app_id')
      .eq('user_id', user.id)
      .eq('status', 'active')

    const enabledAppSlugs = integrations?.map(i => i.app_id) || []

    console.log('[Tools API] Fetching tools for apps:', enabledAppSlugs)

    // Fetch tools from Pipedream
    const tools = await getPipedreamTools(user.id, enabledAppSlugs)

    return NextResponse.json({
      tools,
      count: tools.length,
      apps: enabledAppSlugs,
    })
  } catch (error: any) {
    console.error('[Tools API] Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch tools', details: error.message },
      { status: 500 }
    )
  }
}
