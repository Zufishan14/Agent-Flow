import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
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
    const { name, workspaceId } = body

    // Get the source agent
    const { data: sourceAgent, error: fetchError } = await supabase
      .from('agents')
      .select(`
        *,
        agent_tools (*)
      `)
      .eq('id', agentId)
      .single()

    if (fetchError || !sourceAgent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    // Create duplicate agent
    const { data: newAgent, error: createError } = await supabase
      .from('agents')
      .insert({
        user_id: user.id,
        workspace_id: workspaceId || null,
        name: name || `${sourceAgent.name} (Copy)`,
        description: sourceAgent.description,
        instructions: sourceAgent.instructions,
        model: sourceAgent.model,
        temperature: sourceAgent.temperature,
        max_tokens: sourceAgent.max_tokens,
        is_private: true, // Always private for duplicates
        is_template: false,
        category: sourceAgent.category,
        gradient: sourceAgent.gradient,
        icon: sourceAgent.icon,
        conversation_starters: sourceAgent.conversation_starters,
      })
      .select()
      .single()

    if (createError) {
      console.error('Error creating duplicate agent:', createError)
      return NextResponse.json({ error: createError.message }, { status: 500 })
    }

    // Duplicate tools
    if (sourceAgent.agent_tools && sourceAgent.agent_tools.length > 0) {
      const toolInserts = sourceAgent.agent_tools.map((tool: any) => ({
        agent_id: newAgent.id,
        tool_type: tool.tool_type,
        tool_name: tool.tool_name,
        enabled: tool.enabled,
        config: tool.config,
      }))

      await supabase.from('agent_tools').insert(toolInserts)
    }

    // Create default configuration
    await supabase
      .from('agent_configurations')
      .insert({
        agent_id: newAgent.id,
        user_id: user.id,
        orchestration_type: 'langchain',
        agent_type: 'openai_functions',
        memory_enabled: true,
        memory_type: 'buffer',
        memory_window: 10,
        max_iterations: 10,
        max_execution_time: 300000,
        streaming_enabled: true,
      })

    return NextResponse.json({ agent: newAgent }, { status: 201 })
  } catch (error) {
    console.error('Error in agent duplicate:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
