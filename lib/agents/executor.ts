import { createClient } from '@/lib/supabase/server'
import { getVirtualKeyForModel } from '@/lib/portkey/client'
import type { Agent, AgentExecution, AgentStep } from './types'

export class AgentExecutor {
  private agent: Agent
  private tools: Map<string, any>

  constructor(agent: Agent) {
    this.agent = agent
    this.tools = new Map()
    this.registerTools()
  }

  private registerTools() {
    // Register available tools from agent configuration
    if (this.agent.tools && Array.isArray(this.agent.tools)) {
      this.agent.tools.forEach((tool) => {
        if (tool.enabled) {
          switch (tool.tool_type) {
            case 'web_search':
              this.tools.set('webSearch', this.webSearchTool.bind(this))
              break
            case 'image_generation':
              this.tools.set('generateImage', this.imageGenerationTool.bind(this))
              break
            case 'pipedream_action':
              this.tools.set('pipedreamAction', this.pipedreamActionTool.bind(this))
              break
          }
        }
      })
    }
  }

  async execute(prompt: string, userId: string, chatId?: string): Promise<AgentExecution> {
    const supabase = await createClient()
    
    // Create execution record
    const { data: execution, error: execError } = await supabase
      .from('agent_executions')
      .insert({
        agent_id: this.agent.id,
        user_id: userId,
        chat_id: chatId || null,
        status: 'running',
        steps: [],
      })
      .select()
      .single()

    if (execError || !execution) {
      throw new Error('Failed to create execution record')
    }

    const steps: AgentStep[] = []

    try {
      // Build system prompt with agent instructions
      const toolNames = Array.from(this.tools.keys())
      const systemPrompt = `${this.agent.instructions}

${toolNames.length > 0 ? `You have access to the following tools: ${toolNames.join(', ')}` : ''}

${toolNames.length > 0 ? `When you need to use a tool, indicate it clearly in your response.` : ''}`

      // Use the chat API to execute agent
      // For now, we'll do a simplified execution that just uses the chat endpoint
      const response = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          tools: {
            webSearch: this.tools.has('webSearch'),
            deepResearch: false,
            imageGeneration: this.tools.has('generateImage'),
            model: this.agent.model,
          },
        }),
      })

      if (!response.ok) {
        throw new Error('Chat API request failed')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let finalAnswer = ''

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          finalAnswer += chunk
        }
      }

      // Update execution with results
      await supabase
        .from('agent_executions')
        .update({
          status: 'completed',
          steps,
          result: finalAnswer,
          completed_at: new Date().toISOString(),
        })
        .eq('id', execution.id)

      return {
        ...execution,
        steps,
        result: finalAnswer,
        status: 'completed',
        completed_at: new Date().toISOString(),
      }
    } catch (error) {
      // Update execution with error
      await supabase
        .from('agent_executions')
        .update({
          status: 'failed',
          steps,
          error: error instanceof Error ? error.message : 'Unknown error',
          completed_at: new Date().toISOString(),
        })
        .eq('id', execution.id)

      throw error
    }
  }

  // Tool implementations
  private async webSearchTool(params: { query: string }): Promise<string> {
    const { performExaSearch } = await import('@/lib/exa/client')
    const results = await performExaSearch(params.query, 5)
    return JSON.stringify(results)
  }

  private async imageGenerationTool(params: { prompt: string }): Promise<string> {
    const fal = await import('@fal-ai/serverless-client')
    
    const result = await fal.subscribe('fal-ai/flux/schnell', {
      input: {
        prompt: params.prompt,
        image_size: 'square_hd',
      },
    })

    return result.images?.[0]?.url || 'Image generation failed'
  }

  private async pipedreamActionTool(params: { action: string; data: any }): Promise<string> {
    // Will be implemented when Pipedream integration is complete
    return JSON.stringify({ message: 'Pipedream integration pending', params })
  }
}

