import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AgentExecutionInterface } from '@/components/dashboard/agent-execution-interface'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Bot, Settings } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface PageProps {
  params: Promise<{ agentId: string }>
}

async function getAgent(agentId: string) {
  const supabase = await createClient()
  
  const { data: agent, error } = await supabase
    .from('agents')
    .select(`
      *,
      agent_tools (*)
    `)
    .eq('id', agentId)
    .single()

  if (error || !agent) {
    return null
  }

  return agent
}

export default async function AgentExecutePage({ params }: PageProps) {
  const { agentId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/signin')
  }

  const agent = await getAgent(agentId)

  if (!agent) {
    redirect('/dashboard/agents')
  }

  if (agent.user_id !== user.id) {
    redirect('/dashboard/agents')
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/agents">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Bot className="h-8 w-8" />
              {agent.name}
            </h1>
            <p className="text-muted-foreground">{agent.description}</p>
          </div>
        </div>
        <Link href={`/dashboard/agents/${agent.id}/settings`}>
          <Button variant="outline" className="gap-2">
            <Settings className="h-4 w-4" />
            Configure
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Model</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{agent.model}</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Enabled Tools</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {agent.agent_tools?.filter((t: any) => t.enabled).length || 0}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Orchestration</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary" className="text-sm">
              LangChain
            </Badge>
          </CardContent>
        </Card>
      </div>

      {agent.agent_tools && agent.agent_tools.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Available Tools</CardTitle>
            <CardDescription>
              Tools that this agent can use during execution
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {agent.agent_tools
                .filter((tool: any) => tool.enabled)
                .map((tool: any) => (
                  <Badge key={tool.id} variant="outline">
                    {tool.tool_type.replace('_', ' ')}
                  </Badge>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Suspense fallback={<ExecutionInterfaceSkeleton />}>
        <AgentExecutionInterface
          agentId={agent.id}
          agentName={agent.name}
        />
      </Suspense>
    </div>
  )
}

function ExecutionInterfaceSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-96" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-10 w-32" />
      </CardContent>
    </Card>
  )
}
