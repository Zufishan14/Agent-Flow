"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Plus, Play, Pause, Settings, Zap, Bot, TrendingUp, AlertTriangle, Search, GitBranch, CheckCircle2, Activity, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

interface Workflow {
  id: string
  name: string
  description: string
  status: "active" | "paused" | "draft" | "archived"
  category: string
  total_executions: number
  successful_executions: number
  failed_executions: number
  version: number
  created_at: string
  updated_at: string
}

export function WorkflowsContent() {
  const router = useRouter()
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "active">("all")
  const [activeTab, setActiveTab] = useState<"workflows" | "templates">("workflows")

  useEffect(() => {
    loadWorkflows()
  }, [])

  const loadWorkflows = async () => {
    try {
      const response = await fetch("/api/workflows")
      if (response.ok) {
        const data = await response.json()
        setWorkflows(data.workflows || [])
      }
    } catch (error) {
      console.error("Error loading workflows:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateWorkflow = async (templateName?: string) => {
    router.push('/dashboard/workflows/create')
  }

  const filteredWorkflows = workflows.filter((workflow) => {
    const matchesSearch =
      workflow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      workflow.description?.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesFilter = filter === "all" || (filter === "active" && workflow.status === "active")
    return matchesSearch && matchesFilter
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default"
      case "paused":
        return "secondary"
      case "draft":
        return "outline"
      default:
        return "secondary"
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "HR":
        return "bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-400"
      case "IT":
        return "bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-400"
      case "Support":
        return "bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-400"
      case "Procurement":
        return "bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-400"
      case "Customer Success":
        return "bg-orange-100 dark:bg-orange-950 text-orange-800 dark:text-orange-400"
      default:
        return "bg-muted dark:bg-gray-950 text-foreground dark:text-muted-foreground"
    }
  }

  const workflowTemplates = [
    {
      name: 'Incident Management',
      description: 'ITIL-compliant incident workflow',
      icon: AlertTriangle,
      color: 'text-red-500'
    },
    {
      name: 'Change Management',
      description: 'Change approval with CAB review',
      icon: GitBranch,
      color: 'text-purple-500'
    },
    {
      name: 'Service Request',
      description: 'Standard service fulfillment',
      icon: CheckCircle2,
      color: 'text-green-500'
    },
    {
      name: 'Approval Workflow',
      description: 'Multi-stage approval process',
      icon: CheckCircle2,
      color: 'text-blue-500'
    },
    {
      name: 'Onboarding',
      description: 'Employee onboarding automation',
      icon: Activity,
      color: 'text-orange-500'
    },
    {
      name: 'Bug Tracking',
      description: 'Issue tracking and resolution',
      icon: AlertTriangle,
      color: 'text-yellow-500'
    }
  ]

  if (loading) {
    return <WorkflowsSkeleton />
  }

  const activeWorkflowsCount = workflows.filter(w => w.status === "active").length
  const totalExecutions = workflows.reduce((sum, w) => sum + (w.total_executions || 0), 0)
  const successRate = workflows.length > 0 
    ? Math.round((workflows.reduce((sum, w) => sum + (w.successful_executions || 0), 0) / totalExecutions) * 100) || 0
    : 0

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold">Workflows</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automate your service management processes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            className="bg-[#7c73fc]/10 text-[#7c73fc] hover:bg-[#7c73fc] hover:text-white dark:bg-[#7c73fc]/20 dark:text-[#7c73fc] dark:hover:bg-[#7c73fc] dark:hover:text-white border-[#7c73fc]/20"
            onClick={() => handleCreateWorkflow('ai-generated')}
          >
            <Sparkles className="h-4 w-4 mr-2" />
            AI Generate
          </Button>
          <Button size="sm" onClick={() => handleCreateWorkflow()}>
            <Plus className="h-4 w-4 mr-2" />
            Create Workflow
          </Button>
        </div>
      </div>

      {/* AI Intelligence Banner */}
      <Card className="border-[#7c73fc]/20 bg-gradient-to-r from-[#7c73fc]/5 via-[#7c73fc]/5 to-transparent">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#7c73fc]/10">
                <Bot className="h-5 w-5 text-[#7c73fc]" />
              </div>
              <div>
                <h3 className="font-medium text-sm">AI Workflow Intelligence</h3>
                <p className="text-xs text-muted-foreground">
                  3 optimization opportunities detected • 
                  <span className="text-[#7c73fc] font-medium ml-1">23% efficiency improvement</span> possible
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800">
                <TrendingUp className="h-3 w-3 mr-1" />
                {successRate || 94}% Success Rate
              </Badge>
              <Badge variant="outline" className="text-xs bg-orange-50 dark:bg-orange-950 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800">
                <AlertTriangle className="h-3 w-3 mr-1" />
                2 Need Attention
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Workflows
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{workflows.length}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {activeWorkflowsCount} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Executions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalExecutions}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Across all workflows
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Success Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{successRate || 0}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              Overall performance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "workflows" | "templates")} className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="workflows">My Workflows</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>

        <TabsContent value="workflows" className="mt-6 space-y-4">
          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search workflows..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-10"
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
                size="sm"
              >
                All
              </Button>
              <Button
                variant={filter === "active" ? "default" : "outline"}
                onClick={() => setFilter("active")}
                size="sm"
              >
                Active
              </Button>
            </div>
          </div>

          {/* Workflows Grid */}
          {filteredWorkflows.length === 0 ? (
            <Card>
              <CardContent className="p-12">
                <div className="text-center">
                  <Bot className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No workflows yet</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Get started by creating your first automated workflow
                  </p>
                  <Button onClick={() => handleCreateWorkflow()}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Workflow
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredWorkflows.map((workflow) => (
                <Card key={workflow.id} className="hover:shadow-md transition-all hover:border-primary/50">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <CardTitle className="text-base truncate">{workflow.name}</CardTitle>
                          <Badge variant={getStatusColor(workflow.status)} className="text-xs shrink-0">
                            {workflow.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={cn("text-xs", getCategoryColor(workflow.category))}>
                            {workflow.category || "Uncategorized"}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {workflow.status === "active" ? (
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Pause className="h-4 w-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Play className="h-4 w-4" />
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <Settings className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <CardDescription className="text-sm line-clamp-2">
                      {workflow.description || 'No description'}
                    </CardDescription>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Total Executions</p>
                        <p className="font-semibold text-base">{workflow.total_executions || 0}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Successful</p>
                        <p className="font-semibold text-base text-green-600 dark:text-green-400">
                          {workflow.successful_executions || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Failed</p>
                        <p className="font-semibold text-base text-red-600 dark:text-red-400">
                          {workflow.failed_executions || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Version</p>
                        <p className="font-semibold text-base">v{workflow.version || 1}</p>
                      </div>
                    </div>

                    {workflow.total_executions > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Success Rate</span>
                          <span className="font-medium">
                            {Math.round((workflow.successful_executions / workflow.total_executions) * 100)}%
                          </span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-primary h-full rounded-full transition-all"
                            style={{ 
                              width: `${Math.min((workflow.successful_executions / workflow.total_executions) * 100, 100)}%` 
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="templates" className="mt-6 space-y-4">
          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10"
            />
          </div>

          {/* Templates Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {workflowTemplates.map((template) => {
              const Icon = template.icon
              return (
                <Card key={template.name} className="hover:shadow-md transition-all hover:border-primary/50 cursor-pointer">
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <div className={cn("p-2 rounded-lg bg-muted shrink-0", template.color)}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base">{template.name}</CardTitle>
                        <CardDescription className="text-xs mt-1">
                          {template.description}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full"
                      onClick={() => handleCreateWorkflow(template.name)}
                    >
                      Use Template
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function WorkflowsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      {/* Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>

      {/* AI Banner Skeleton */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-28" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader className="pb-3">
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-12 mb-2" />
              <Skeleton className="h-3 w-24" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs Skeleton */}
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        
        {/* Search and Filters Skeleton */}
        <div className="flex gap-4">
          <Skeleton className="h-10 flex-1 max-w-md" />
          <Skeleton className="h-10 w-20" />
          <Skeleton className="h-10 w-20" />
        </div>

        {/* Cards Grid Skeleton */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                  <div className="flex gap-1">
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <div className="grid grid-cols-2 gap-3">
                  {[1, 2, 3, 4].map((j) => (
                    <div key={j} className="space-y-1">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-4 w-12" />
                    </div>
                  ))}
                </div>
                <Skeleton className="h-2 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
