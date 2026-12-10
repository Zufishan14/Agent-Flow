import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPipedreamTools } from '@/lib/pipedream-tools'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('[Refresh] Fetching latest integrations for user:', user.id)

    // Get active integrations
    const { data: integrations, error: integrationsError } = await supabase
      .from('integrations')
      .select('app_id, app_name, status')
      .eq('user_id', user.id)
      .eq('status', 'active')

    if (integrationsError) {
      console.error('[Refresh] Error fetching integrations:', integrationsError)
      return NextResponse.json({ error: 'Failed to fetch integrations' }, { status: 500 })
    }

    const activeApps = integrations?.map(i => i.app_id) || []
    console.log('[Refresh] Active apps:', activeApps)

    // Load tools for these apps
    const tools = await getPipedreamTools(user.id, activeApps)
    console.log('[Refresh] Loaded', tools.length, 'tools')

    return NextResponse.json({
      success: true,
      integrations: activeApps,
      toolCount: tools.length,
      tools: tools.map(t => ({
        name: t.name,
        description: t.description,
        app: t.appSlug
      }))
    })

  } catch (error: any) {
    console.error('[Refresh] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
