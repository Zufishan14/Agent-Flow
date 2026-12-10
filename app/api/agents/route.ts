import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const filter = searchParams.get('filter') || 'all'

    let query = supabase
      .from('agents')
      .select(`
        *,
        agent_tools (*)
      `)
      .order('created_at', { ascending: false })

    // Apply filters
    if (filter === 'created') {
      query = query.eq('user_id', user.id).eq('is_template', false)
    } else if (filter === 'shared') {
      query = query.eq('is_private', false).eq('is_template', false).neq('user_id', user.id)
    } else if (filter === 'templates') {
      query = query.eq('is_template', true)
    }
    // 'all' shows everything user has access to (handled by RLS)

    const { data: agents, error } = await query

    if (error) {
      console.error('Error fetching agents:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Get user profile for author names
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, username')

    const profileMap = new Map(
      profiles?.map(p => [p.id, p.full_name || p.username || 'Unknown']) || []
    )

    // Format agents for frontend
    const formattedAgents = agents?.map(agent => ({
      id: agent.id,
      name: agent.name,
      description: agent.description || 'No description provided',
      author: agent.user_id === user.id 
        ? `${profileMap.get(agent.user_id) || 'You'} (You)`
        : profileMap.get(agent.user_id) || 'Unknown',
      messages: agent.usage_count || 0,
      isPrivate: agent.is_private,
      isTemplate: agent.is_template,
      category: agent.category,
      gradient: agent.gradient,
      icon: agent.icon,
      model: agent.model,
      instructions: agent.instructions,
      conversationStarters: agent.conversation_starters || [],
      tools: agent.agent_tools?.map((t: any) => t.tool_name) || [],
      createdAt: agent.created_at,
      updatedAt: agent.updated_at,
    })) || []

    return NextResponse.json({ agents: formattedAgents })
  } catch (error) {
    console.error('Error in agents API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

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
      workspaceId,
    } = body

    // Validate required fields
    if (!name || !instructions) {
      return NextResponse.json(
        { error: 'Name and instructions are required' },
        { status: 400 }
      )
    }

    // Insert agent
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .insert({
        user_id: user.id,
        workspace_id: workspaceId || null,
        name,
        description,
        instructions,
        model: model || 'claude-sonnet-4',
        temperature: temperature || 0.7,
        max_tokens: maxTokens || 4096,
        is_private: isPrivate !== undefined ? isPrivate : true,
        is_template: false,
        category,
        gradient,
        icon,
        conversation_starters: conversationStarters || [],
      })
      .select()
      .single()

    if (agentError) {
      console.error('Error creating agent:', agentError)
      return NextResponse.json({ error: agentError.message }, { status: 500 })
    }

    // Insert tools if provided
    if (tools && tools.length > 0) {
      const toolInserts = tools.map((tool: any) => ({
        agent_id: agent.id,
        tool_type: tool.type || 'custom',
        tool_name: tool.name,
        enabled: tool.enabled !== undefined ? tool.enabled : true,
        config: tool.config || {},
      }))

      const { error: toolsError } = await supabase
        .from('agent_tools')
        .insert(toolInserts)

      if (toolsError) {
        console.error('Error creating agent tools:', toolsError)
        // Don't fail the request, just log the error
      }
    }

    // Create default configuration
    const { error: configError } = await supabase
      .from('agent_configurations')
      .insert({
        agent_id: agent.id,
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

    if (configError) {
      console.error('Error creating agent configuration:', configError)
      // Don't fail the request, just log the error
    }

    return NextResponse.json({ agent }, { status: 201 })
  } catch (error) {
    console.error('Error in agents POST:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
