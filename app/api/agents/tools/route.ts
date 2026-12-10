import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { agentId, toolType, enabled, config } = body

    if (!agentId || !toolType) {
      return NextResponse.json(
        { error: 'agentId and toolType are required' },
        { status: 400 }
      )
    }

    // Verify agent ownership
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id, user_id')
      .eq('id', agentId)
      .single()

    if (agentError || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    if (agent.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Insert or update tool
    const { data: tool, error: toolError } = await supabase
      .from('agent_tools')
      .upsert({
        agent_id: agentId,
        tool_type: toolType,
        tool_name: toolType, // Use tool_type as tool_name for built-in tools
        enabled: enabled !== undefined ? enabled : true,
        config: config || {},
      }, {
        onConflict: 'agent_id,tool_type',
      })
      .select()
      .single()

    if (toolError) {
      console.error('Error creating/updating tool:', toolError)
      return NextResponse.json({ error: toolError.message }, { status: 500 })
    }

    return NextResponse.json({ tool }, { status: 201 })
  } catch (error) {
    console.error('Error in tools POST:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const agentId = searchParams.get('agentId')

    if (!agentId) {
      return NextResponse.json(
        { error: 'agentId is required' },
        { status: 400 }
      )
    }

    // Verify agent access
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('id, user_id, is_private')
      .eq('id', agentId)
      .single()

    if (agentError || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    if (agent.is_private && agent.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Get agent tools
    const { data: tools, error: toolsError } = await supabase
      .from('agent_tools')
      .select('*')
      .eq('agent_id', agentId)

    if (toolsError) {
      console.error('Error fetching tools:', toolsError)
      return NextResponse.json({ error: toolsError.message }, { status: 500 })
    }

    return NextResponse.json({ tools: tools || [] })
  } catch (error) {
    console.error('Error in tools GET:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const toolId = searchParams.get('toolId')

    if (!toolId) {
      return NextResponse.json(
        { error: 'toolId is required' },
        { status: 400 }
      )
    }

    // Verify tool ownership through agent
    const { data: tool, error: toolFetchError } = await supabase
      .from('agent_tools')
      .select('id, agent_id, agents(user_id)')
      .eq('id', toolId)
      .single()

    if (toolFetchError || !tool) {
      return NextResponse.json({ error: 'Tool not found' }, { status: 404 })
    }

    if ((tool.agents as any).user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 })
    }

    // Delete tool
    const { error: deleteError } = await supabase
      .from('agent_tools')
      .delete()
      .eq('id', toolId)

    if (deleteError) {
      console.error('Error deleting tool:', deleteError)
      return NextResponse.json({ error: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in tools DELETE:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
