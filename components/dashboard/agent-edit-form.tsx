"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { X, Plus, Sparkles, Loader2 } from "lucide-react"

const AVAILABLE_TOOLS = [
  { type: 'search', name: 'DuckDuckGo Search', description: 'Search the web for information' },
  { type: 'search', name: 'Tavily Search', description: 'Advanced web search' },
  { type: 'image_generation', name: 'fal.ai', description: 'Generate AI images' },
  { type: 'automation', name: 'Composio', description: 'Connect 100+ tools' },
  { type: 'integration', name: 'Slack', description: 'Slack integration' },
  { type: 'integration', name: 'Gmail', description: 'Gmail integration' },
  { type: 'integration', name: 'Notion', description: 'Notion integration' },
  { type: 'integration', name: 'Google Drive', description: 'Google Drive integration' },
  { type: 'integration', name: 'Jira', description: 'Jira integration' },
]

const MODEL_OPTIONS = [
  'claude-sonnet-4',
  'gpt-4o',
  'gpt-4-turbo',
  'claude-3-opus',
  'claude-3-sonnet',
]

const CATEGORY_OPTIONS = [
  'Productivity',
  'Marketing',
  'Operations',
  'Development',
  'Research',
  'Creative',
  'General',
]

export function AgentEditForm({ agentId }: { agentId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    instructions: '',
    model: 'claude-sonnet-4',
    temperature: 0.7,
    maxTokens: 4096,
    isPrivate: true,
    category: 'General',
    icon: '🤖',
  })
  const [conversationStarters, setConversationStarters] = useState<string[]>([''])
  const [selectedTools, setSelectedTools] = useState<typeof AVAILABLE_TOOLS>([])

  useEffect(() => {
    loadAgent()
  }, [agentId])

  const loadAgent = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/agents/${agentId}`)
      if (response.ok) {
        const { agent } = await response.json()
        setFormData({
          name: agent.name,
          description: agent.description || '',
          instructions: agent.instructions,
          model: agent.model,
          temperature: agent.temperature,
          maxTokens: agent.max_tokens,
          isPrivate: agent.is_private,
          category: agent.category || 'General',
          icon: agent.icon || '🤖',
        })
        setConversationStarters(agent.conversation_starters?.length > 0 ? agent.conversation_starters : [''])
        
        // Map tools
        const tools = agent.agent_tools?.map((t: any) => 
          AVAILABLE_TOOLS.find(at => at.name === t.tool_name)
        ).filter(Boolean) || []
        setSelectedTools(tools)
      } else {
        alert('Failed to load agent')
        router.push('/dashboard/assistants')
      }
    } catch (error) {
      console.error('Error loading agent:', error)
      alert('Failed to load agent')
      router.push('/dashboard/assistants')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          conversationStarters: conversationStarters.filter(s => s.trim()),
          tools: selectedTools,
        }),
      })

      if (response.ok) {
        router.push('/dashboard/assistants')
      } else {
        const error = await response.json()
        alert(`Failed to update agent: ${error.error}`)
      }
    } catch (error) {
      console.error('Error updating agent:', error)
      alert('Failed to update agent')
    } finally {
      setSaving(false)
    }
  }

  const addConversationStarter = () => {
    setConversationStarters([...conversationStarters, ''])
  }

  const removeConversationStarter = (index: number) => {
    setConversationStarters(conversationStarters.filter((_, i) => i !== index))
  }

  const updateConversationStarter = (index: number, value: string) => {
    const updated = [...conversationStarters]
    updated[index] = value
    setConversationStarters(updated)
  }

  const toggleTool = (tool: typeof AVAILABLE_TOOLS[0]) => {
    if (selectedTools.find(t => t.name === tool.name)) {
      setSelectedTools(selectedTools.filter(t => t.name !== tool.name))
    } else {
      setSelectedTools([...selectedTools, tool])
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold mb-2">Edit Agent</h1>
        <p className="text-muted-foreground">
          Update your agent's configuration and capabilities
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
            <CardDescription>Define your agent's identity and purpose</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Agent Name *</Label>
                <Input
                  id="name"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Research Assistant"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="icon">Icon</Label>
                <Input
                  id="icon"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                  placeholder="🤖"
                  maxLength={2}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of what your agent does"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between pt-8">
                <Label htmlFor="private">Private Agent</Label>
                <Switch
                  id="private"
                  checked={formData.isPrivate}
                  onCheckedChange={(checked) => setFormData({ ...formData, isPrivate: checked })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>Instructions *</CardTitle>
            <CardDescription>Define how your agent should behave and respond</CardDescription>
          </CardHeader>
          <CardContent>
            <Textarea
              required
              value={formData.instructions}
              onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
              placeholder="You are a helpful assistant that..."
              rows={10}
              className="font-mono text-sm"
            />
          </CardContent>
        </Card>

        {/* Model Configuration */}
        <Card>
          <CardHeader>
            <CardTitle>Model Configuration</CardTitle>
            <CardDescription>Choose the AI model and parameters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="model">Model</Label>
                <Select 
                  value={formData.model} 
                  onValueChange={(value) => setFormData({ ...formData, model: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MODEL_OPTIONS.map(model => (
                      <SelectItem key={model} value={model}>{model}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="temperature">Temperature: {formData.temperature}</Label>
                <Input
                  id="temperature"
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={formData.temperature}
                  onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxTokens">Max Tokens</Label>
                <Input
                  id="maxTokens"
                  type="number"
                  min="256"
                  max="32000"
                  step="256"
                  value={formData.maxTokens}
                  onChange={(e) => setFormData({ ...formData, maxTokens: parseInt(e.target.value) })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tools */}
        <Card>
          <CardHeader>
            <CardTitle>Tools & Integrations</CardTitle>
            <CardDescription>Select tools your agent can use</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {AVAILABLE_TOOLS.map((tool) => (
                <div
                  key={tool.name}
                  onClick={() => toggleTool(tool)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    selectedTools.find(t => t.name === tool.name)
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-sm">{tool.name}</h4>
                      <p className="text-xs text-muted-foreground">{tool.description}</p>
                    </div>
                    {selectedTools.find(t => t.name === tool.name) && (
                      <Sparkles className="h-4 w-4 text-primary" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Conversation Starters */}
        <Card>
          <CardHeader>
            <CardTitle>Conversation Starters</CardTitle>
            <CardDescription>Suggest prompts to help users get started</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {conversationStarters.map((starter, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  value={starter}
                  onChange={(e) => updateConversationStarter(index, e.target.value)}
                  placeholder="e.g., Research the latest AI trends"
                />
                {conversationStarters.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeConversationStarter(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addConversationStarter}
              className="w-full"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Conversation Starter
            </Button>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/dashboard/assistants')}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
