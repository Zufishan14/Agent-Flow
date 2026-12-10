export interface Agent {
  id: string
  user_id: string
  workspace_id: string
  name: string
  description: string
  instructions: string
  model: string
  temperature: number
  max_tokens: number
  conversation_starters: string[]
  avatar_url?: string
  is_private: boolean
  is_template: boolean
  metadata?: Record<string, any>
  created_at: string
  updated_at: string
  tools?: AgentTool[]
}

export interface AgentTool {
  id: string
  agent_id: string
  tool_type: 'web_search' | 'image_generation' | 'pipedream_action' | 'custom'
  tool_config: Record<string, any>
  enabled: boolean
  created_at: string
}

export interface AgentExecution {
  id: string
  agent_id: string
  user_id: string
  chat_id?: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  steps: AgentStep[]
  result?: string
  error?: string
  created_at: string
  completed_at?: string
}

export interface AgentStep {
  type: 'thought' | 'action' | 'observation'
  content: string
  tool_used?: string
  timestamp: string
}

