'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, Send, Brain, Wrench, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import ReactMarkdown from 'react-markdown'

interface AgentExecutionInterfaceProps {
  agentId: string
  agentName: string
}

interface ExecutionStep {
  type: 'thought' | 'tool_call' | 'tool_response' | 'observation' | 'answer' | 'error' | 'status'
  data: any
  stepNumber?: number
  timestamp: string
}

export function AgentExecutionInterface({ agentId, agentName }: AgentExecutionInterfaceProps) {
  const [prompt, setPrompt] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)
  const [steps, setSteps] = useState<ExecutionStep[]>([])
  const [finalAnswer, setFinalAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [executionStats, setExecutionStats] = useState<{
    totalSteps: number
    durationMs: number
  } | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    // Auto-scroll to bottom when new steps are added
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [steps])

  const handleExecute = async () => {
    if (!prompt.trim()) return

    setIsExecuting(true)
    setSteps([])
    setFinalAnswer(null)
    setError(null)
    setExecutionStats(null)

    try {
      const response = await fetch(`/api/agents/${agentId}/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          sessionId: `session_${Date.now()}`,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to start agent execution')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response body')
      }

      while (true) {
        const { done, value } = await reader.read()
        
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            
            if (data === '[DONE]') {
              setIsExecuting(false)
              continue
            }

            try {
              const event: ExecutionStep = JSON.parse(data)
              
              setSteps(prev => [...prev, event])

              if (event.type === 'answer') {
                setFinalAnswer(event.data.answer)
                setExecutionStats({
                  totalSteps: event.data.totalSteps,
                  durationMs: event.data.durationMs,
                })
              }

              if (event.type === 'error') {
                setError(event.data.error)
                setIsExecuting(false)
              }
            } catch (parseError) {
              console.error('Failed to parse SSE data:', parseError)
            }
          }
        }
      }

    } catch (err) {
      console.error('Agent execution error:', err)
      setError(err instanceof Error ? err.message : 'An unknown error occurred')
      setIsExecuting(false)
    }
  }

  const handleCancel = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    setIsExecuting(false)
  }

  const getStepIcon = (type: string) => {
    switch (type) {
      case 'thought':
        return <Brain className="h-4 w-4 text-blue-500" />
      case 'tool_call':
        return <Wrench className="h-4 w-4 text-purple-500" />
      case 'tool_response':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
      case 'observation':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />
      default:
        return null
    }
  }

  const renderStepContent = (step: ExecutionStep) => {
    switch (step.type) {
      case 'thought':
        return (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{step.data.thought}</p>
            {step.data.action && (
              <Badge variant="outline" className="text-xs">
                Action: {step.data.action}
              </Badge>
            )}
          </div>
        )
      
      case 'tool_call':
        return (
          <div className="space-y-1">
            <p className="text-sm font-medium">Calling tool: {step.data.toolName}</p>
            <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
              {JSON.stringify(step.data.toolInput, null, 2)}
            </pre>
          </div>
        )
      
      case 'tool_response':
        return (
          <div className="space-y-1">
            <p className="text-sm font-medium">Tool response:</p>
            <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">
              {typeof step.data.toolOutput === 'string' 
                ? step.data.toolOutput 
                : JSON.stringify(step.data.toolOutput, null, 2)}
            </pre>
          </div>
        )
      
      case 'observation':
        return (
          <p className="text-sm italic text-muted-foreground">
            {step.data.observation}
          </p>
        )
      
      case 'status':
        return (
          <div className="flex items-center gap-2">
            {step.data.status === 'running' && <Loader2 className="h-4 w-4 animate-spin" />}
            {step.data.status === 'completed' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
            {step.data.status === 'failed' && <XCircle className="h-4 w-4 text-red-500" />}
            <p className="text-sm">{step.data.message}</p>
          </div>
        )
      
      case 'error':
        return (
          <div className="space-y-1">
            <p className="text-sm font-medium text-red-500">Error: {step.data.error}</p>
            {step.data.stack && (
              <pre className="text-xs bg-red-50 dark:bg-red-950 p-2 rounded overflow-x-auto max-h-40">
                {step.data.stack}
              </pre>
            )}
          </div>
        )
      
      default:
        return <p className="text-sm text-muted-foreground">Unknown step type</p>
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Execute {agentName}</CardTitle>
          <CardDescription>
            Run your agent with LangChain orchestration and see real-time execution steps
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Textarea
              placeholder="Enter your prompt or question..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              disabled={isExecuting}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  handleExecute()
                }
              }}
            />
            <div className="flex items-center gap-2">
              <Button
                onClick={handleExecute}
                disabled={isExecuting || !prompt.trim()}
                className="gap-2"
              >
                {isExecuting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Executing...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Execute Agent
                  </>
                )}
              </Button>
              {isExecuting && (
                <Button onClick={handleCancel} variant="outline">
                  Cancel
                </Button>
              )}
              <p className="text-xs text-muted-foreground ml-auto">
                Press Cmd/Ctrl + Enter to execute
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {(steps.length > 0 || finalAnswer || error) && (
        <Card>
          <CardHeader>
            <CardTitle>Execution Trace</CardTitle>
            <CardDescription>
              Follow the agent's reasoning and tool usage in real-time
              {executionStats && (
                <span className="ml-2">
                  • {executionStats.totalSteps} steps • {(executionStats.durationMs / 1000).toFixed(2)}s
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea ref={scrollRef} className="h-[500px] pr-4">
              <div className="space-y-4">
                {steps.map((step, index) => (
                  <div
                    key={index}
                    className="flex gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex-shrink-0 mt-1">
                      {getStepIcon(step.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="secondary" className="text-xs">
                          {step.type.replace('_', ' ')}
                        </Badge>
                        {step.stepNumber && (
                          <Badge variant="outline" className="text-xs">
                            Step {step.stepNumber}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground ml-auto">
                          {new Date(step.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      {renderStepContent(step)}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {finalAnswer && (
        <Card className="border-green-200 dark:border-green-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Final Answer
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <ReactMarkdown>{finalAnswer}</ReactMarkdown>
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-red-200 dark:border-red-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-500">
              <XCircle className="h-5 w-5" />
              Execution Failed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
