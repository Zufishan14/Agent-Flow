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
    const { workspaceId, initialMessage } = body

    // Get the agent
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('*')
      .eq('id', agentId)
      .single()

    if (agentError || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
    }

    // Create a new chat
    const { data: chat, error: chatError } = await supabase
      .from('chats')
      .insert({
        user_id: user.id,
        workspace_id: workspaceId || agent.workspace_id || null,
        title: `Chat with ${agent.name}`,
        model: agent.model,
        metadata: {
          agentId: agentId,
          agentName: agent.name,
        },
      })
      .select()
      .single()

    if (chatError) {
      console.error('Error creating chat:', chatError)
      return NextResponse.json({ error: chatError.message }, { status: 500 })
    }

    // Add system message with agent instructions
    await supabase.from('messages').insert({
      chat_id: chat.id,
      role: 'system',
      content: agent.instructions,
    })

    // Add initial user message if provided
    if (initialMessage) {
      await supabase.from('messages').insert({
        chat_id: chat.id,
        role: 'user',
        content: initialMessage,
      })
    }

    // Increment usage count
    await supabase
      .from('agents')
      .update({ usage_count: (agent.usage_count || 0) + 1 })
      .eq('id', agentId)

    return NextResponse.json({ 
      chat,
      redirectUrl: `/dashboard/chat/${chat.id}`,
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating agent chat:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
