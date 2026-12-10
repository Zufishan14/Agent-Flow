"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Plus, Upload, Mic, Maximize2, Trash2, Check, AlertCircle, Loader2 } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

// Define available tools that match the backend implementation
interface Tool {
  id: string
  name: string
  description: string
  icon: string
  enabled: boolean
  category: 'built-in' | 'integration'
  requiresConfig?: boolean
}

const AVAILABLE_TOOLS: Tool[] = [
  {
    id: 'web_search',
    name: 'Web Search',
    description: 'Search the web for current information using Exa API. Perfect for real-time data and recent news.',
    icon: '🌐',
    enabled: false,
    category: 'built-in',
  },
  {
    id: 'image_generation',
    name: 'Image Generation',
    description: 'Generate images from text descriptions using fal.ai. Create visuals based on natural language.',
    icon: '🎨',
    enabled: false,
    category: 'built-in',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Perform mathematical calculations and evaluate expressions. Supports basic and complex math.',
    icon: '🔢',
    enabled: false,
    category: 'built-in',
  },
]

const AVAILABLE_MODELS = [
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'OpenAI', supportsTools: true },
  { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'OpenAI', supportsTools: true },
  { id: 'gpt-4', name: 'GPT-4', provider: 'OpenAI', supportsTools: true },
  { id: 'claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', provider: 'Anthropic', supportsTools: true },
  { id: 'claude-3-opus', name: 'Claude 3 Opus', provider: 'Anthropic', supportsTools: true },
  { id: 'grok-2', name: 'Grok 2', provider: 'xAI', supportsTools: true },
]

export function AgentCreationForm() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Form state
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [instructions, setInstructions] = useState("")
  const [conversationStarters, setConversationStarters] = useState<string[]>([''])
  const [temperature, setTemperature] = useState([0.7])
  const [selectedModel, setSelectedModel] = useState("gpt-4o")
  const [tools, setTools] = useState<Tool[]>(AVAILABLE_TOOLS)
  const [isPrivate, setIsPrivate] = useState(true)

  const toggleTool = (toolId: string) => {
    setTools(prev => prev.map(tool => 
      tool.id === toolId ? { ...tool, enabled: !tool.enabled } : tool
    ))
  }

  const addConversationStarter = () => {
    if (conversationStarters.length < 4) {
      setConversationStarters([...conversationStarters, ''])
    }
  }

  const updateConversationStarter = (index: number, value: string) => {
    const updated = [...conversationStarters]
    updated[index] = value
    setConversationStarters(updated)
  }

  const removeConversationStarter = (index: number) => {
    setConversationStarters(conversationStarters.filter((_, i) => i !== index))
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!name.trim()) {
      newErrors.name = "Name is required"
    }

    if (!instructions.trim()) {
      newErrors.instructions = "Instructions are required"
    }

    if (instructions.trim().length < 20) {
      newErrors.instructions = "Instructions should be at least 20 characters"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validateForm()) {
      toast.error("Please fix the errors before submitting")
      return
    }

    setIsSubmitting(true)

    try {
      // Create agent
      const agentResponse = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: description || undefined,
          instructions,
          model: selectedModel,
          temperature: temperature[0],
          conversationStarters: conversationStarters.filter(s => s.trim()),
          isPrivate,
        }),
      })

      if (!agentResponse.ok) {
        throw new Error('Failed to create agent')
      }

      const { agent } = await agentResponse.json()

      // Add tools to agent
      const enabledTools = tools.filter(t => t.enabled)
      if (enabledTools.length > 0) {
        const toolPromises = enabledTools.map(tool =>
          fetch('/api/agents/tools', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              agentId: agent.id,
              toolType: tool.id,
              enabled: true,
            }),
          })
        )

        await Promise.all(toolPromises)
      }

      toast.success("Agent created successfully!")
      router.push(`/dashboard/assistants`)
    } catch (error) {
      console.error('Error creating agent:', error)
      toast.error("Failed to create agent. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const enabledToolCount = tools.filter(t => t.enabled).length
  const selectedModelInfo = AVAILABLE_MODELS.find(m => m.id === selectedModel)

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-background">
      {/* Main Content - Left Side */}
      <div className="flex-1 overflow-y-auto border-r">
        <div className="max-w-3xl mx-auto p-8 space-y-8">
          {/* Header */}
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">Create New Agent</h1>
            <p className="text-sm text-muted-foreground">
              Configure your AI agent with custom instructions, tools, and capabilities.
            </p>
          </div>

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">
              Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="name"
              placeholder="e.g., Research Assistant, Data Analyst, Content Writer"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (errors.name) setErrors({ ...errors, name: '' })
              }}
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {errors.name}
              </p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="A brief description of what this agent does (shown in the agent list)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[80px] resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Optional: Help users understand what this agent is designed for
            </p>
          </div>

          {/* Instructions */}
          <div className="space-y-2">
            <Label htmlFor="instructions">
              Instructions <span className="text-red-500">*</span>
            </Label>
            <p className="text-sm text-muted-foreground">
              Define how your agent should behave, its personality, and task guidelines.
            </p>
            <Textarea
              id="instructions"
              placeholder="Example: You are a helpful research assistant that specializes in finding accurate information. Always cite your sources and verify facts before responding. Be concise but thorough in your explanations."
              value={instructions}
              onChange={(e) => {
                setInstructions(e.target.value)
                if (errors.instructions) setErrors({ ...errors, instructions: '' })
              }}
              className={`min-h-[200px] resize-none ${errors.instructions ? 'border-red-500' : ''}`}
            />
            {errors.instructions && (
              <p className="text-sm text-red-500 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                {errors.instructions}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {instructions.length} characters • Recommended: at least 20 characters
            </p>
          </div>

          {/* Conversation Starters */}
          <div className="space-y-3">
            <Label>Conversation Starters (Optional)</Label>
            <p className="text-sm text-muted-foreground">
              Suggest example prompts to help users get started
            </p>
            {conversationStarters.map((starter, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  placeholder={`Example ${index + 1}: e.g., "Search for recent AI developments"`}
                  value={starter}
                  onChange={(e) => updateConversationStarter(index, e.target.value)}
                />
                {conversationStarters.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeConversationStarter(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {conversationStarters.length < 4 && (
              <Button
                variant="outline"
                size="sm"
                onClick={addConversationStarter}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add conversation starter
              </Button>
            )}
          </div>

          {/* Tools Section - COMPLETELY REDESIGNED */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Tools & Capabilities</span>
                <Badge variant={enabledToolCount > 0 ? "default" : "secondary"}>
                  {enabledToolCount} enabled
                </Badge>
              </CardTitle>
              <CardDescription>
                Enable tools to give your agent additional capabilities. These tools are executed when needed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {tools.map((tool) => (
                <div
                  key={tool.id}
                  className={`flex items-start gap-4 p-4 rounded-lg border-2 transition-all ${
                    tool.enabled 
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20' 
                      : 'border-border bg-card hover:border-muted-foreground/30'
                  }`}
                >
                  <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-background border text-2xl flex-shrink-0">
                    {tool.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4 className="font-medium">{tool.name}</h4>
                      <Switch
                        checked={tool.enabled}
                        onCheckedChange={() => toggleTool(tool.id)}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">{tool.description}</p>
                    {tool.enabled && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                        <Check className="h-3 w-3" />
                        <span>This tool will be available to your agent</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {enabledToolCount === 0 && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No tools enabled. Your agent will only use its knowledge without external capabilities.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Model Selection */}
          <div className="space-y-3">
            <Label>Model</Label>
            <p className="text-sm text-muted-foreground">
              Select the AI model that will power your agent
            </p>
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABLE_MODELS.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    <div className="flex items-center justify-between gap-8">
                      <span>{model.name}</span>
                      <span className="text-xs text-muted-foreground">{model.provider}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedModelInfo && (
              <p className="text-xs text-muted-foreground">
                {selectedModelInfo.supportsTools 
                  ? '✓ Supports tool calling' 
                  : '⚠️ Limited tool support'}
              </p>
            )}
          </div>

          {/* Temperature/Creativity */}
          <div className="space-y-4">
            <Label>Temperature (Creativity)</Label>
            <p className="text-sm text-muted-foreground">
              Lower values make responses more focused and deterministic. Higher values make them more creative.
            </p>
            <div className="space-y-4">
              <div className="flex items-center justify-center">
                <Badge variant="outline" className="text-base px-4 py-1">
                  {temperature[0].toFixed(1)}
                </Badge>
              </div>
              <Slider 
                value={temperature} 
                onValueChange={setTemperature} 
                min={0} 
                max={2} 
                step={0.1} 
                className="w-full" 
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>0.0 - Focused</span>
                <span>1.0 - Balanced</span>
                <span>2.0 - Creative</span>
              </div>
            </div>
          </div>

          {/* Privacy */}
          <div className="flex items-center justify-between p-4 rounded-lg border">
            <div className="space-y-1">
              <Label htmlFor="privacy">Private Agent</Label>
              <p className="text-sm text-muted-foreground">
                Only you can use this agent
              </p>
            </div>
            <Switch
              id="privacy"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4 border-t">
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-8"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Agent'
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/dashboard/assistants')}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>

      {/* Preview Panel - Right Side */}
      <div className="w-[400px] bg-muted/20 flex flex-col">
        <div className="border-b px-6 py-4">
          <h3 className="text-sm font-semibold">Preview</h3>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center mb-4 text-2xl">
            {name[0]?.toUpperCase() || '🤖'}
          </div>
          <h2 className="text-xl font-semibold mb-1 text-center">{name || "Untitled Agent"}</h2>
          <p className="text-sm text-muted-foreground mb-6">By You • {isPrivate ? 'Private' : 'Public'}</p>
          
          {description && (
            <p className="text-sm text-center text-muted-foreground mb-4 px-4">
              {description}
            </p>
          )}

          {enabledToolCount > 0 && (
            <div className="w-full px-4 mb-4">
              <p className="text-xs text-muted-foreground mb-2">Enabled Tools:</p>
              <div className="flex flex-wrap gap-2">
                {tools.filter(t => t.enabled).map(tool => (
                  <Badge key={tool.id} variant="secondary" className="text-xs">
                    {tool.icon} {tool.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {selectedModelInfo && (
            <div className="w-full px-4 mb-4">
              <p className="text-xs text-muted-foreground mb-1">Model:</p>
              <Badge variant="outline">{selectedModelInfo.name}</Badge>
            </div>
          )}
        </div>
        <div className="border-t p-4">
          <div className="relative">
            <Input 
              placeholder="Ask your agent..." 
              className="pr-10" 
              disabled
            />
            <Button 
              size="icon" 
              className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
              disabled
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
