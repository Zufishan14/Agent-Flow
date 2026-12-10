"use client"

import { useState, useEffect } from "react"
import { Search, Plus, ChevronDown } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { AgentConfigModal } from "./agent-config-modal"

interface Agent {
  id: string
  name: string
  description: string
  author: string
  messages: number
  isPrivate: boolean
  isTemplate?: boolean
  category?: string
  gradient?: string
  icon?: string
  model?: string
  instructions?: string
  conversationStarters?: string[]
  tools?: string[]
  createdAt?: string
  updatedAt?: string
}

interface AgentTemplate {
  id: string
  name: string
  description: string
  category: string
  gradient: string
  icon: string
  inputType: string
  instructions: string
  conversationStarters: string[]
  tools: string[]
  defaultModel: string
}

const recommendedTemplates: AgentTemplate[] = []

export function AgentsContent() {
  const [searchQuery, setSearchQuery] = useState("")
  const [activeTab, setActiveTab] = useState<"all" | "created" | "shared">("all")
  const [sortBy, setSortBy] = useState("most-used")
  const [selectedAgent, setSelectedAgent] = useState<AgentTemplate | null>(null)
  const [showAgentModal, setShowAgentModal] = useState(false)
  const [agents, setAgents] = useState<Agent[]>([])
  const [templates, setTemplates] = useState<AgentTemplate[]>(recommendedTemplates)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAgents()
    loadTemplates()
  }, [activeTab])

  const loadTemplates = async () => {
    try {
      const response = await fetch('/api/agents?filter=templates')
      const data = await response.json()
      
      if (data.agents) {
        const formattedTemplates: AgentTemplate[] = data.agents.map((a: Agent) => ({
          id: a.id,
          name: a.name,
          description: a.description || '',
          category: a.category || 'General',
          gradient: a.gradient || 'from-blue-500 to-purple-500',
          icon: a.icon || '🤖',
          inputType: 'text',
          instructions: a.instructions || '',
          conversationStarters: a.conversationStarters || [],
          tools: a.tools || [],
          defaultModel: a.model || 'Claude Sonnet 4.5',
        }))
        setTemplates(formattedTemplates)
      }
    } catch (error) {
      console.error('Error loading templates:', error)
    }
  }

  const loadAgents = async () => {
    try {
      setLoading(true)
      
      // Determine filter parameter based on active tab
      let filterParam = activeTab
      const response = await fetch(`/api/agents?filter=${filterParam}`)
      const data = await response.json()
      
      if (data.agents) {
        setAgents(data.agents.filter((a: Agent) => !a.isTemplate))
      }
    } catch (error) {
      console.error('Error loading agents:', error)
    } finally {
      setLoading(false)
    }
  }

  const filteredAgents = agents.filter((agent) => agent.name.toLowerCase().includes(searchQuery.toLowerCase()))

  const handleTemplateClick = (template: AgentTemplate) => {
    setSelectedAgent(template)
    setShowAgentModal(true)
  }

  const handleUseTemplate = async (agent: AgentTemplate) => {
    try {
      const response = await fetch(`/api/agents/${agent.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: agent.name }),
      })
      
      if (response.ok) {
        const { agent: newAgent } = await response.json()
        console.log('Agent created from template:', newAgent)
        setShowAgentModal(false)
        // Reload agents list
        await loadAgents()
        // Show success message
        alert(`Agent "${newAgent.name}" created successfully!`)
      } else {
        const error = await response.json()
        console.error('Error using template:', error)
        alert('Failed to create agent from template')
      }
    } catch (error) {
      console.error('Error using template:', error)
      alert('Failed to create agent from template')
    }
  }

  const handleDuplicate = async (agent: AgentTemplate) => {
    try {
      const response = await fetch(`/api/agents/${agent.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `${agent.name} (Copy)` }),
      })
      
      if (response.ok) {
        const { agent: newAgent } = await response.json()
        console.log('Agent duplicated:', newAgent)
        setShowAgentModal(false)
        await loadAgents()
        alert(`Agent "${newAgent.name}" created successfully!`)
      } else {
        const error = await response.json()
        console.error('Error duplicating agent:', error)
        alert('Failed to duplicate agent')
      }
    } catch (error) {
      console.error('Error duplicating agent:', error)
      alert('Failed to duplicate agent')
    }
  }

  const handleChat = async (agent: AgentTemplate) => {
    try {
      const response = await fetch(`/api/agents/${agent.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      
      if (response.ok) {
        const { redirectUrl } = await response.json()
        console.log('Chat created, redirecting to:', redirectUrl)
        setShowAgentModal(false)
        window.location.href = redirectUrl
      } else {
        const error = await response.json()
        console.error('Error starting chat:', error)
        alert('Failed to start chat with agent')
      }
    } catch (error) {
      console.error('Error starting chat:', error)
      alert('Failed to start chat with agent')
    }
  }

  const handleDeleteAgent = async (agentId: string) => {
    if (!confirm('Are you sure you want to delete this agent?')) {
      return
    }

    try {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        console.log('Agent deleted successfully')
        await loadAgents()
      } else {
        const error = await response.json()
        console.error('Error deleting agent:', error)
        alert('Failed to delete agent')
      }
    } catch (error) {
      console.error('Error deleting agent:', error)
      alert('Failed to delete agent')
    }
  }

  const handleChatWithAgent = async (agentId: string) => {
    try {
      const response = await fetch(`/api/agents/${agentId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      
      if (response.ok) {
        const { redirectUrl } = await response.json()
        window.location.href = redirectUrl
      } else {
        const error = await response.json()
        console.error('Error starting chat:', error)
        alert('Failed to start chat')
      }
    } catch (error) {
      console.error('Error starting chat:', error)
      alert('Failed to start chat')
    }
  }

  return (
    <div className="flex flex-col items-center w-full min-h-screen bg-background">
      <div className="w-full max-w-5xl px-6 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex-1" />
            <h1 className="text-3xl font-semibold flex-1">Agents</h1>
            <div className="flex-1 flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                    Create agent
                    <ChevronDown className="ml-2 h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem asChild className="cursor-pointer py-2.5">
                    <Link href="/dashboard/assistants/new" className="flex items-center">
                      <Plus className="mr-3 h-4 w-4" />
                      <span>Start from scratch</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer py-2.5">
                    <Link href="/dashboard/assistants/templates" className="flex items-center">
                      <svg
                        className="mr-3 h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                      <span>Use template</span>
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <p className="text-muted-foreground text-sm">
            Pre-configured chat templates that combine custom instructions, knowledge, and skills. See all agents you
            have access to below.
          </p>
        </div>

        {/* Recommended Templates */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium">Recommended templates</h2>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/assistants/templates"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                View all
              </Link>
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {templates.map((template) => (
              <button
                key={template.id}
                onClick={() => handleTemplateClick(template)}
                className="rounded-lg overflow-hidden border border-border hover:border-foreground/20 transition-colors cursor-pointer text-left"
              >
                <div className={`h-24 bg-gradient-to-br ${template.gradient} flex items-center justify-center`}>
                  <div className="w-10 h-10 rounded-full bg-background/20 backdrop-blur-sm flex items-center justify-center text-2xl">
                    {template.icon}
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-medium mb-1">{template.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">{template.description}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search agents"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeTab === "all"
                  ? "bg-background border border-border text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setActiveTab("created")}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeTab === "created"
                  ? "bg-background border border-border text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Created by you
            </button>
            <button
              onClick={() => setActiveTab("shared")}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                activeTab === "shared"
                  ? "bg-background border border-border text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Shared with you
            </button>
            <span className="text-sm text-muted-foreground ml-2">
              {loading ? 'Loading...' : `${filteredAgents.length} Agent${filteredAgents.length !== 1 ? 's' : ''}`}
            </span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                Most used
                <ChevronDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setSortBy("most-used")}>Most used</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy("recently-created")}>Recently created</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy("alphabetical")}>Alphabetical</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Agents List */}
        <div className="space-y-3">
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading agents...</div>
          ) : filteredAgents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No agents found. Create your first agent to get started!
            </div>
          ) : (
            filteredAgents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center gap-4 p-4 rounded-lg border border-border hover:border-foreground/20 transition-colors group"
              >
                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  {agent.icon ? (
                    <span className="text-xl">{agent.icon}</span>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium mb-1">{agent.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {agent.description}
                    <span className="mx-2">•</span>
                    By {agent.author}
                    <span className="mx-2">•</span>
                    {agent.messages}+ Messages
                    <span className="mx-2">•</span>
                    <span className="inline-flex items-center gap-1">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
                      </svg>
                      {agent.isPrivate ? "Private" : "Public"}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button 
                    variant="default" 
                    size="sm"
                    onClick={() => handleChatWithAgent(agent.id)}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="mr-1.5"
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    Chat
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = `/dashboard/assistants/${agent.id}/edit`}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="mr-1.5"
                    >
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                    Edit
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                          <circle cx="12" cy="12" r="1" />
                          <circle cx="12" cy="5" r="1" />
                          <circle cx="12" cy="19" r="1" />
                        </svg>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleDuplicate({ id: agent.id, name: agent.name } as any)}>
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDeleteAgent(agent.id)}
                        className="text-red-600 focus:text-red-600"
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <AgentConfigModal
        agent={selectedAgent}
        open={showAgentModal}
        onOpenChange={setShowAgentModal}
        onUseTemplate={handleUseTemplate}
        onDuplicate={handleDuplicate}
        onChat={handleChat}
      />
    </div>
  )
}
