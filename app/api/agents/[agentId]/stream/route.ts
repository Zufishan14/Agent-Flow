import { type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { LangChainOrchestrator } from '@/lib/agents/langchain-orchestrator'
import { getAgentConfig, createAgentRun, updateAgentRun, createAgentStep, updateAgentStep } from '@/lib/graphql/agent-orchestration'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    const { agentId } = await params
    const body = await request.json()
    const { prompt, sessionId } = body

    if (!prompt) {
      return new Response('Prompt is required', { status: 400 })
    }

    const { data: agentData, error: agentError } = await supabase
      .from('agents')
      .select(`
        *,
        agent_tools (*)
      `)
      .eq('id', agentId)
      .single()

    if (agentError || !agentData) {
      return new Response('Agent not found', { status: 404 })
    }

    let config = await getAgentConfig(agentId)
    
    if (!config) {
      config = {
        id: '',
        agent_id: agentId,
        user_id: user.id,
        orchestration_type: 'langchain',
        agent_type: 'openai_functions',
        memory_enabled: true,
        memory_type: 'buffer',
        memory_window: 10,
        max_iterations: 10,
        max_execution_time: 300000,
        early_stopping_method: 'force',
        enabled_tools: [],
        tool_choice: 'auto',
        streaming_enabled: true,
        verbose: false,
        return_intermediate_steps: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
    }

    const enabledTools: string[] = []
    if (agentData.agent_tools && Array.isArray(agentData.agent_tools)) {
      agentData.agent_tools.forEach((tool: any) => {
        if (tool.enabled) {
          enabledTools.push(tool.tool_type)
        }
      })
    }

    const run = await createAgentRun({
      agent_id: agentId,
      user_id: user.id,
      workspace_id: agentData.workspace_id,
      input: { prompt, sessionId },
      model: agentData.model,
    })

    await updateAgentRun(run.id, {
      status: 'running',
      started_at: new Date().toISOString(),
    })

    const orchestrator = new LangChainOrchestrator({
      agentId: agentId,
      userId: user.id,
      model: agentData.model || 'gpt-4o',
      instructions: agentData.instructions || 'You are a helpful AI assistant.',
      config: config as any,
      enabledTools,
    })

    const encoder = new TextEncoder()
    let totalSteps = 0
    let totalTokens = 0

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const stepMap = new Map<number, string>()

          for await (const event of orchestrator.executeStreaming(prompt)) {
            const sseData = `data: ${JSON.stringify(event)}\n\n`
            controller.enqueue(encoder.encode(sseData))

            if (event.stepNumber !== undefined) {
              totalSteps = Math.max(totalSteps, event.stepNumber)

              if (!stepMap.has(event.stepNumber)) {
                const step = await createAgentStep({
                  run_id: run.id,
                  step_number: event.stepNumber,
                  step_type: event.type as any,
                  content: event.type === 'thought' ? event.data.thought : undefined,
                  tool_name: event.type === 'tool_call' ? event.data.toolName : undefined,
                  tool_input: event.type === 'tool_call' ? event.data.toolInput : undefined,
                })
                stepMap.set(event.stepNumber, step.id)
              } else {
                const stepId = stepMap.get(event.stepNumber)!
                if (event.type === 'tool_response') {
                  await updateAgentStep(stepId, {
                    tool_output: event.data.toolOutput,
                    status: 'completed',
                    completed_at: new Date().toISOString(),
                  })
                }
              }
            }

            if (event.type === 'answer') {
              await updateAgentRun(run.id, {
                status: 'completed',
                output: { answer: event.data.answer },
                total_steps: event.data.totalSteps,
                total_tokens: totalTokens,
                duration_ms: event.data.durationMs,
                completed_at: new Date().toISOString(),
              })
            }

            if (event.type === 'error') {
              await updateAgentRun(run.id, {
                status: 'failed',
                error: { message: event.data.error, stack: event.data.stack },
                total_steps: totalSteps,
                completed_at: new Date().toISOString(),
              })
            }
          }

          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()

        } catch (error) {
          console.error('Agent streaming error:', error)
          
          await updateAgentRun(run.id, {
            status: 'failed',
            error: {
              message: error instanceof Error ? error.message : 'Unknown error',
              stack: error instanceof Error ? error.stack : undefined,
            },
            total_steps: totalSteps,
            completed_at: new Date().toISOString(),
          })

          const errorEvent = {
            type: 'error',
            data: {
              error: error instanceof Error ? error.message : 'Unknown error occurred',
            },
            timestamp: new Date().toISOString(),
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`))
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    })

  } catch (error) {
    console.error('Agent stream setup error:', error)
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Agent execution failed',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    )
  }
}
