/**
 * Pipedream API Client for workflow automation
 */
export interface PipedreamWorkflow {
  id: string
  name: string
  description?: string
  pipedream_workflow_id: string
  trigger_type: 'webhook' | 'scheduled' | 'manual'
  app_integrations: string[]
  config: Record<string, any>
  enabled: boolean
}

export interface WorkflowExecution {
  id: string
  workflow_id: string
  pipedream_execution_id?: string
  status: 'success' | 'failure' | 'running'
  input_data?: any
  output_data?: any
  error?: string
  started_at: string
  completed_at?: string
}

export class PipedreamClient {
  private apiKey: string
  private clientId?: string
  private clientSecret?: string
  private baseUrl = 'https://api.pipedream.com/v1'

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.PIPEDREAM_API_KEY || ''
    this.clientId = process.env.PIPEDREAM_CLIENT_ID
    this.clientSecret = process.env.PIPEDREAM_CLIENT_SECRET
  }

  private isConfigured(): boolean {
    return !!this.apiKey && this.apiKey.length > 0
  }

  /**
   * Trigger a Pipedream workflow
   */
  async triggerWorkflow(workflowId: string, data: any): Promise<{ id: string; status: string }> {
    if (!this.isConfigured()) {
      throw new Error('Pipedream API key is not configured')
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/workflows/${workflowId}/invoke`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Pipedream workflow trigger failed: ${response.status} ${errorText}`)
      }

      return await response.json()
    } catch (error) {
      console.error('Pipedream workflow trigger error:', error)
      throw error
    }
  }

  /**
   * Get workflow execution status
   */
  async getWorkflowExecution(executionId: string): Promise<any> {
    if (!this.isConfigured()) {
      throw new Error('Pipedream API key is not configured')
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/event_sources/${executionId}`,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(`Failed to fetch execution: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error('Pipedream execution fetch error:', error)
      throw error
    }
  }

  /**
   * List workflows (from Pipedream API)
   */
  async listWorkflows(): Promise<any[]> {
    if (!this.isConfigured()) {
      console.log('Pipedream API key is not configured. Returning empty.')
      return []
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/workflows`,
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error(`Failed to list workflows: ${response.status}`)
      }

      const data = await response.json()
      return data.data || []
    } catch (error) {
      console.error('Pipedream list workflows error:', error)
      return []
    }
  }
}

// Singleton instance
let pipedreamClientInstance: PipedreamClient | null = null

export function getPipedreamClient(): PipedreamClient {
  if (!pipedreamClientInstance) {
    pipedreamClientInstance = new PipedreamClient()
  }
  return pipedreamClientInstance
}

