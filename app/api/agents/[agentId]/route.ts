import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { agentId } = await params

    const { data: agent, error } = await supabase
      .from('agents')
      .select(`
        *,
        agent_tools (*),
        agent_configurations (*)
      `)
      .eq('id', agentId)
      .single()

    if (error) {
      console.error('Error fetching agent:', error)
      return NextResponse.json({ error: error.message }, { status: 404 })
    }

    return NextResponse.json({ agent })
  } catch (error) {
    console.error('Error in agent GET:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { agentId } = await params
    const body = await request.json()
    const {
      name,
      description,
      instructions,
      model,
      temperature,
      maxTokens,
      isPrivate,
      category,
      gradient,
      icon,
      conversationStarters,
      tools,
    } = body

    // Update agent
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .update({
        name,
        description,
        instructions,
        model,
        temperature,
        max_tokens: maxTokens,
        is_private: isPrivate,
        category,
        gradient,
        icon,
        conversation_starters: conversationStarters,
        updated_at: new Date().toISOString(),
      })
      .eq('id', agentId)
      .eq('user_id', user.id)
      .select()
      .single()

    if (agentError) {
      console.error('Error updating agent:', agentError)
      return NextResponse.json({ error: agentError.message }, { status: 500 })
    }

    // Update tools if provided
    if (tools) {
      // Delete existing tools
      await supabase
        .from('agent_tools')
        .delete()
        .eq('agent_id', agentId)

      // Insert new tools
      if (tools.length > 0) {
        const toolInserts = tools.map((tool: any) => ({
          agent_id: agentId,
          tool_type: tool.type || 'custom',
          tool_name: tool.name,
          enabled: tool.enabled !== undefined ? tool.enabled : true,
          config: tool.config || {},
        }))

        await supabase.from('agent_tools').insert(toolInserts)
      }
    }

    return NextResponse.json({ agent })
  } catch (error) {
    console.error('Error in agent PUT:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { agentId } = await params

    const { error } = await supabase
      .from('agents')
      .delete()
      .eq('id', agentId)
      .eq('user_id', user.id)

    if (error) {
      console.error('Error deleting agent:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in agent DELETE:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
