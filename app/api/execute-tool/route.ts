import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 60

/**
 * POST /api/execute-tool
 * Execute an app action or trigger via Pipedream
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { toolKey, appId, params } = await request.json()

    if (!toolKey || !appId) {
      return NextResponse.json(
        { error: 'Missing toolKey or appId' },
        { status: 400 }
      )
    }

    console.log('[ExecuteTool] Executing:', { toolKey, appId, params })

    // Get integration details
    const { data: integration } = await supabase
      .from('integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('app_id', appId)
      .eq('status', 'active')
      .single()

    if (!integration) {
      return NextResponse.json(
        { error: 'Integration not found or inactive' },
        { status: 404 }
      )
    }

    // Execute via Pipedream
    const pipedreamUrl = `https://api.pipedream.com/v1/sources/${integration.account_id}/event`
    
    const response = await fetch(pipedreamUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.PIPEDREAM_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: toolKey,
        params: params || {},
        user_id: user.id,
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      console.error('[ExecuteTool] Pipedream error:', error)
      return NextResponse.json(
        { error: 'Tool execution failed', details: error },
        { status: response.status }
      )
    }

    const result = await response.json()
    
    return NextResponse.json({
      success: true,
      result,
    })
  } catch (error: any) {
    console.error('[ExecuteTool] Error:', error)
    return NextResponse.json(
      { error: 'Failed to execute tool', details: error.message },
      { status: 500 }
    )
  }
}
