import { ChatOpenAI } from '@langchain/openai'
import { ChatPromptTemplate, MessagesPlaceholder } from '@langchain/core/prompts'
import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import type { BaseChatModel } from '@langchain/core/language_models/chat_models'
import type { AgentConfig } from '@/lib/graphql/agent-orchestration'
import { performExaSearch } from '@/lib/exa/client'
import * as fal from '@fal-ai/serverless-client'
import { HumanMessage, AIMessage, BaseMessage, ToolMessage } from '@langchain/core/messages'
import { convertToOpenAITool } from '@langchain/core/utils/function_calling'

export interface AgentOrchestrationOptions {
  agentId: string
  userId: string
  model: string
  instructions: string
  config: AgentConfig
  enabledTools: string[]
}

export interface StreamEvent {
  type: 'thought' | 'tool_call' | 'tool_response' | 'observation' | 'answer' | 'error' | 'status'
  data: any
  stepNumber?: number
  timestamp: string
}

export class LangChainOrchestrator {
  private llm!: ChatOpenAI
  private config: AgentConfig
  private tools: DynamicStructuredTool[] = []
  private chatHistory: BaseMessage[] = []
  private toolMap: Map<string, DynamicStructuredTool> = new Map()

  constructor(private options: AgentOrchestrationOptions) {
    this.config = options.config
    this.initializeLLM()
    this.initializeTools()
  }

  private initializeLLM() {
    const { model } = this.options

    // Use Portkey with OpenRouter virtual key for all models
    let modelName = model
    
    // Map common model names to OpenRouter format
    if (model.startsWith('gpt-')) {
      modelName = `openai/${model}` // e.g., openai/gpt-4o
    } else if (model.startsWith('claude-')) {
      if (model.includes('3.5') || model.includes('sonnet')) {
        modelName = 'anthropic/claude-3.5-sonnet'
      } else if (model.includes('opus')) {
        modelName = 'anthropic/claude-3-opus'
      } else {
        modelName = `anthropic/${model}`
      }
    } else if (model.startsWith('grok-')) {
      modelName = `x-ai/${model}`
    }
    // For other models, assume they're already in the correct format

    console.log(`[LangChain] Initializing model: ${modelName} via Portkey OpenRouter...`)

    // Initialize ChatOpenAI with Portkey using OpenRouter virtual key
    this.llm = new ChatOpenAI({
      modelName,
      temperature: 0.7,
      openAIApiKey: 'dummy-key', // Required but not used with Portkey
      configuration: {
        baseURL: 'https://api.portkey.ai/v1',
        defaultHeaders: {
          'x-portkey-api-key': process.env.PORTKEY_API_KEY || '',
          'x-portkey-virtual-key': process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER || '',
        },
      },
      streaming: this.config.streaming_enabled,
      verbose: this.config.verbose,
    })
  }

  private initializeTools() {
    const { enabledTools } = this.options

    if (enabledTools.includes('web_search')) {
      const tool = this.createWebSearchTool()
      this.tools.push(tool)
      this.toolMap.set(tool.name, tool)
    }

    if (enabledTools.includes('image_generation')) {
      const tool = this.createImageGenerationTool()
      this.tools.push(tool)
      this.toolMap.set(tool.name, tool)
    }

    if (enabledTools.includes('calculator')) {
      const tool = this.createCalculatorTool()
      this.tools.push(tool)
      this.toolMap.set(tool.name, tool)
    }
  }

  private createWebSearchTool() {
    return new DynamicStructuredTool({
      name: 'web_search',
      description: 'Search the web for current information. Use this when you need up-to-date facts, news, or information not in your training data.',
      schema: z.object({
        query: z.string().describe('The search query'),
        numResults: z.number().optional().default(5).describe('Number of results to return'),
      }),
      func: async ({ query, numResults }) => {
        try {
          const results = await performExaSearch(query, numResults)
          return JSON.stringify(results, null, 2)
        } catch (error) {
          return `Error performing web search: ${error instanceof Error ? error.message : 'Unknown error'}`
        }
      },
    })
  }

  private createImageGenerationTool() {
    return new DynamicStructuredTool({
      name: 'generate_image',
      description: 'Generate an image from a text description using AI. The generated image URL will be returned.',
      schema: z.object({
        prompt: z.string().describe('Detailed description of the image to generate'),
        aspectRatio: z.enum(['square', 'portrait', 'landscape']).optional().default('square'),
      }),
      func: async ({ prompt, aspectRatio }) => {
        try {
          const sizeMap = {
            square: 'square_hd',
            portrait: 'portrait_4_3',
            landscape: 'landscape_16_9',
          }

          const result: any = await fal.subscribe('fal-ai/flux/schnell', {
            input: {
              prompt,
              image_size: sizeMap[aspectRatio],
            },
          })

          return result.images?.[0]?.url || 'Image generation failed'
        } catch (error) {
          return `Error generating image: ${error instanceof Error ? error.message : 'Unknown error'}`
        }
      },
    })
  }

  private createCalculatorTool() {
    return new DynamicStructuredTool({
      name: 'calculator',
      description: 'Perform mathematical calculations. Supports basic arithmetic and more complex expressions.',
      schema: z.object({
        expression: z.string().describe('The mathematical expression to evaluate (e.g., "2 + 2", "sqrt(16)", "10 * (5 + 3)")'),
      }),
      func: async ({ expression }) => {
        try {
          const sanitized = expression.replace(/[^0-9+\-*/(). ]/g, '')
          const result = new Function(`return ${sanitized}`)()
          return `Result: ${result}`
        } catch (error) {
          return `Error evaluating expression: ${error instanceof Error ? error.message : 'Invalid expression'}`
        }
      },
    })
  }

  /**
   * CRITICAL FIX: Implement proper agent loop with tool calling
   * This is the core agent execution logic that:
   * 1. Sends messages to LLM with tools
   * 2. Checks if LLM wants to call tools
   * 3. Executes requested tools
   * 4. Sends results back to LLM
   * 5. Repeats until LLM provides final answer
   */
  private async *executeAgentLoop(input: string): AsyncGenerator<StreamEvent> {
    const { instructions } = this.options
    const maxIterations = this.config.max_iterations || 10
    let iteration = 0
    let stepNumber = 0

    // Build message history
    const messages: BaseMessage[] = [
      new HumanMessage(instructions),
      ...this.chatHistory,
      new HumanMessage(input),
    ]

    while (iteration < maxIterations) {
      iteration++
      stepNumber++

      // Invoke LLM with tools bound
      yield {
        type: 'thought',
        data: { 
          thought: `Processing step ${stepNumber}...`,
          iteration 
        },
        stepNumber,
        timestamp: new Date().toISOString(),
      }

      // CRITICAL FIX: Bind tools using bindTools() method
      let response
      if (this.tools.length > 0) {
        const llmWithTools = this.llm.bindTools(this.tools)
        response = await llmWithTools.invoke(messages)
      } else {
        response = await this.llm.invoke(messages)
      }

      // Check if LLM wants to call tools
      const toolCalls = (response as any).tool_calls || []

      if (toolCalls.length === 0) {
        // No tool calls - LLM provided final answer
        const content = response.content || 'No response generated'
        yield {
          type: 'answer',
          data: {
            answer: typeof content === 'string' ? content : JSON.stringify(content),
            totalIterations: iteration,
            totalSteps: stepNumber,
          },
          stepNumber,
          timestamp: new Date().toISOString(),
        }

        // Store in memory if enabled
        if (this.config.memory_enabled) {
          this.chatHistory.push(new HumanMessage(input))
          this.chatHistory.push(response)
        }

        break
      }

      // LLM wants to call tools - execute them
      messages.push(response)

      for (const toolCall of toolCalls) {
        stepNumber++

        yield {
          type: 'tool_call',
          data: {
            toolName: toolCall.name,
            toolInput: toolCall.args,
            toolCallId: toolCall.id,
          },
          stepNumber,
          timestamp: new Date().toISOString(),
        }

        try {
          const tool = this.toolMap.get(toolCall.name)
          if (!tool) {
            throw new Error(`Tool ${toolCall.name} not found`)
          }

          // Execute the tool
          const toolOutput = await tool.invoke(toolCall.args)

          yield {
            type: 'tool_response',
            data: {
              toolName: toolCall.name,
              toolOutput,
            },
            stepNumber,
            timestamp: new Date().toISOString(),
          }

          // Add tool result to messages
          messages.push(new ToolMessage({
            content: toolOutput,
            tool_call_id: toolCall.id,
          }))

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error'
          
          yield {
            type: 'tool_response',
            data: {
              toolName: toolCall.name,
              toolOutput: `Error: ${errorMessage}`,
              error: true,
            },
            stepNumber,
            timestamp: new Date().toISOString(),
          }

          messages.push(new ToolMessage({
            content: `Error executing tool: ${errorMessage}`,
            tool_call_id: toolCall.id,
          }))
        }
      }

      // Continue loop - LLM will process tool results
    }

    if (iteration >= maxIterations) {
      yield {
        type: 'observation',
        data: {
          observation: `Reached maximum iterations (${maxIterations})`,
        },
        stepNumber: stepNumber + 1,
        timestamp: new Date().toISOString(),
      }
    }
  }

  async *executeStreaming(input: string): AsyncGenerator<StreamEvent> {
    const startTime = Date.now()
    let stepNumber = 0
    let totalSteps = 0

    try {
      yield {
        type: 'status',
        data: { status: 'running', message: 'Agent execution started' },
        timestamp: new Date().toISOString(),
      }

      // Run the agent loop
      for await (const event of this.executeAgentLoop(input)) {
        yield event
        if (event.stepNumber !== undefined) {
          totalSteps = Math.max(totalSteps, event.stepNumber)
        }
      }

      yield {
        type: 'status',
        data: { 
          status: 'completed', 
          message: 'Agent execution completed successfully',
          totalSteps,
          durationMs: Date.now() - startTime,
        },
        timestamp: new Date().toISOString(),
      }

    } catch (error) {
      yield {
        type: 'error',
        data: {
          error: error instanceof Error ? error.message : 'Unknown error occurred',
          stack: error instanceof Error ? error.stack : undefined,
        },
        timestamp: new Date().toISOString(),
      }

      yield {
        type: 'status',
        data: { status: 'failed', message: 'Agent execution failed' },
        timestamp: new Date().toISOString(),
      }
    }
  }

  async execute(input: string) {
    const startTime = Date.now()
    const steps: any[] = []

    try {
      let finalAnswer = ''

      for await (const event of this.executeAgentLoop(input)) {
        steps.push(event)
        if (event.type === 'answer') {
          finalAnswer = event.data.answer
        }
      }

      return {
        output: finalAnswer,
        intermediateSteps: steps,
        durationMs: Date.now() - startTime,
      }
    } catch (error) {
      throw error
    }
  }

  async addMemory(userMessage: string, assistantMessage: string) {
    if (this.config.memory_enabled) {
      this.chatHistory.push(new HumanMessage(userMessage))
      this.chatHistory.push(new AIMessage(assistantMessage))
    }
  }

  async getMemory() {
    return this.chatHistory
  }

  async clearMemory() {
    this.chatHistory = []
  }
}
