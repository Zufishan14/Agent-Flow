import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { LangChainOrchestrator } from '@/lib/agents/langchain-orchestrator'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ chatId: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { chatId } = await params
    const body = await request.json()
    const { content } = body

    if (!content || typeof content !== 'string') {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 })
    }

    // Get the chat
    const { data: chat, error: chatError } = await supabase
      .from('chats')
      .select('*, messages(*)')
      .eq('id', chatId)
      .single()

    if (chatError || !chat) {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 })
    }

    // Verify user owns this chat
    if (chat.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Add user message
    const { data: userMessage, error: userMessageError } = await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role: 'user',
        content,
      })
      .select()
      .single()

    if (userMessageError) {
      console.error('Error creating user message:', userMessageError)
      return NextResponse.json({ error: 'Failed to create message' }, { status: 500 })
    }

    // Check if this is an agent chat
    const agentId = chat.metadata?.agentId

    if (agentId) {
      // Agent chat - use orchestration
      return handleAgentChat(chatId, agentId, content, user.id, chat, supabase)
    } else {
      // Regular chat - use simple AI response
      return handleRegularChat(chatId, content, chat, supabase)
    }
  } catch (error) {
    console.error('Error in chat message endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

async function handleAgentChat(
  chatId: string,
  agentId: string,
  userMessage: string,
  userId: string,
  chat: any,
  supabase: any
) {
  try {
    // Get agent details
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('*, agent_tools(*)')
      .eq('id', agentId)
      .single()

    if (agentError || !agent) {
      throw new Error('Agent not found')
    }

    // Get agent configuration using direct Supabase query instead of GraphQL
    const { data: configData, error: configError } = await supabase
      .from('agent_configurations')
      .select('*')
      .eq('agent_id', agentId)
      .maybeSingle()

    let config = configData
    
    if (!config) {
      // Create default config if none exists
      config = {
        id: '',
        agent_id: agentId,
        user_id: userId,
        orchestration_type: 'langchain',
        agent_type: 'openai_functions',
        memory_enabled: true,
        memory_type: 'buffer',
        memory_window: 10,
        max_iterations: 10,
        max_execution_time: 300000,
        early_stopping_method: 'force',
        enabled_tools: agent.agent_tools?.filter((t: any) => t.enabled).map((t: any) => t.tool_name) || [],
        tool_choice: 'auto',
        streaming_enabled: false, // No streaming for chat mode
        verbose: false,
        return_intermediate_steps: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    }

    // Get chat history for context and add to orchestrator memory
    const chatHistory = chat.messages
      .filter((m: any) => m.role !== 'system')
      .slice(-10) // Last 10 messages for context

    // Initialize orchestrator
    const orchestrator = new LangChainOrchestrator({
      agentId,
      userId,
      model: agent.model || 'gpt-4o',
      instructions: agent.instructions || 'You are a helpful AI assistant.',
      config: config as any,
      enabledTools: config.enabled_tools || [],
    })

    // Add chat history to orchestrator memory
    for (let i = 0; i < chatHistory.length; i += 2) {
      const userMsg = chatHistory[i]
      const assistantMsg = chatHistory[i + 1]
      if (userMsg && assistantMsg && userMsg.role === 'user' && assistantMsg.role === 'assistant') {
        await orchestrator.addMemory(userMsg.content, assistantMsg.content)
      }
    }

    // Execute agent (non-streaming for chat)
    const result = await orchestrator.execute(userMessage)

    // Add assistant response
    const { data: assistantMessage, error: assistantError } = await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role: 'assistant',
        content: result.output || 'I apologize, but I encountered an error.',
        metadata: {
          agentId,
          executionTime: result.durationMs,
        },
      })
      .select()
      .single()

    if (assistantError) {
      throw assistantError
    }

    return NextResponse.json({
      message: assistantMessage,
      agentExecution: {
        executionTime: result.durationMs,
      },
    })
  } catch (error) {
    console.error('Error in agent chat:', error)
    
    // Add error message
    await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role: 'assistant',
        content: 'I apologize, but I encountered an error while processing your request. Please try again.',
        metadata: {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      })

    throw error
  }
}

async function handleRegularChat(
  chatId: string,
  userMessage: string,
  chat: any,
  supabase: any
) {
  try {
    // Import OpenAI for simple chat
    const { ChatOpenAI } = await import('@langchain/openai')
    const { HumanMessage, AIMessage, SystemMessage } = await import('@langchain/core/messages')

    // Get chat history
    const messages = []
    
    // Add system message if exists
    const systemMsg = chat.messages.find((m: any) => m.role === 'system')
    if (systemMsg) {
      messages.push(new SystemMessage(systemMsg.content))
    }

    // Add recent chat history
    chat.messages
      .filter((m: any) => m.role !== 'system')
      .slice(-20) // Last 20 messages
      .forEach((m: any) => {
        if (m.role === 'user') {
          messages.push(new HumanMessage(m.content))
        } else if (m.role === 'assistant') {
          messages.push(new AIMessage(m.content))
        }
      })

    // Add current user message
    messages.push(new HumanMessage(userMessage))

    // Determine virtual key and model format based on model type
    let virtualKey = ''
    let modelName = chat.model || 'gpt-4o'
    
    if (modelName.startsWith('gpt-') || modelName.startsWith('o1-')) {
      // Use OpenAI virtual key - keep model name as-is
      virtualKey = process.env.PORTKEY_VIRTUAL_KEY_OPENAI || ''
      // modelName stays as gpt-4o, gpt-4-turbo, etc.
    } else if (modelName.startsWith('claude-')) {
      // Use OpenRouter virtual key - add anthropic/ prefix
      virtualKey = process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER || ''
      if (modelName.includes('3.5') || modelName.includes('sonnet')) {
        modelName = 'anthropic/claude-3.5-sonnet'
      } else if (modelName.includes('opus')) {
        modelName = 'anthropic/claude-3-opus'
      } else {
        modelName = `anthropic/${modelName}`
      }
    } else if (modelName.startsWith('grok-')) {
      // Use OpenRouter virtual key for Grok
      virtualKey = process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER || ''
      modelName = `x-ai/${modelName}`
    } else {
      // Default to OpenRouter
      virtualKey = process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER || ''
    }

    console.log(`[Chat] Using model: ${modelName} with virtual key: ${virtualKey.substring(0, 10)}...`)

    // Initialize model with Portkey
    const model = new ChatOpenAI({
      modelName,
      temperature: 0.7,
      openAIApiKey: 'dummy-key', // Required but not used
      configuration: {
        baseURL: 'https://api.portkey.ai/v1',
        defaultHeaders: {
          'x-portkey-api-key': process.env.PORTKEY_API_KEY || '',
          'x-portkey-virtual-key': virtualKey,
        },
      },
    })

    // Generate response
    const response = await model.invoke(messages)
    const fullResponse = response.content.toString()

    // Save assistant message
    const { data: assistantMessage, error: assistantError } = await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role: 'assistant',
        content: fullResponse,
      })
      .select()
      .single()

    if (assistantError) {
      throw assistantError
    }

    return NextResponse.json({
      message: assistantMessage,
    })
  } catch (error) {
    console.error('Error in regular chat:', error)
    
    // Add error message
    await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again.',
      })

    throw error
  }
}
