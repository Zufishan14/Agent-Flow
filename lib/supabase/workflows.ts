import { graphqlQuery, subscribeToTable, supabaseAuth } from './graphql-client'
import {
  GET_ALL_WORKFLOWS,
  GET_WORKFLOW_BY_ID,
  CREATE_WORKFLOW,
  UPDATE_WORKFLOW,
  DELETE_WORKFLOW,
  GET_WORKFLOW_EXECUTIONS,
  CREATE_EXECUTION,
  UPDATE_EXECUTION_STATUS,
  GET_ALL_CONTENT,
  CREATE_CONTENT,
  UPDATE_CONTENT,
  DELETE_CONTENT,
  GET_PIPEDREAM_INTEGRATION,
  CREATE_PIPEDREAM_INTEGRATION,
  UPDATE_PIPEDREAM_SYNC,
  TOGGLE_PIPEDREAM_ACTIVE,
  CREATE_WORKFLOW_STEP,
  UPDATE_WORKFLOW_STEP,
  DELETE_WORKFLOW_STEP
} from './graphql-queries'
import { Database } from './database.types'

// Re-export auth client
export { supabaseAuth }

// Types
export type Workflow = Database['public']['Tables']['workflows']['Row']
export type WorkflowInsert = Database['public']['Tables']['workflows']['Insert']
export type WorkflowUpdate = Database['public']['Tables']['workflows']['Update']

export type WorkflowExecution = Database['public']['Tables']['workflow_executions']['Row']
export type Content = Database['public']['Tables']['content']['Row']
export type PipedreamIntegration = Database['public']['Tables']['pipedream_integrations']['Row']

// Workflow operations (GraphQL)
export const workflowOperations = {
  // Create a new workflow
  async create(workflow: WorkflowInsert) {
    const data = await graphqlQuery(CREATE_WORKFLOW, workflow)
    return data.insertIntoworkflowsCollection.records[0]
  },

  // Get all workflows for the current user
  async getAll(userId: string) {
    const data = await graphqlQuery(GET_ALL_WORKFLOWS, { userId })
    return data.workflowsCollection.edges.map((edge: any) => ({
      ...edge.node,
      workflow_steps: edge.node.workflow_stepsCollection?.edges.map((e: any) => e.node) || [],
      pipedream_integrations: edge.node.pipedream_integrationsCollection?.edges.map((e: any) => e.node) || []
    }))
  },

  // Get a single workflow by ID
  async getById(id: string) {
    const data = await graphqlQuery(GET_WORKFLOW_BY_ID, { id })
    const workflow = data.workflowsCollection.edges[0]?.node
    if (!workflow) throw new Error('Workflow not found')
    
    return {
      ...workflow,
      workflow_steps: workflow.workflow_stepsCollection?.edges.map((e: any) => e.node) || [],
      pipedream_integrations: workflow.pipedream_integrationsCollection?.edges.map((e: any) => e.node) || []
    }
  },

  // Update a workflow
  async update(id: string, updates: WorkflowUpdate) {
    const data = await graphqlQuery(UPDATE_WORKFLOW, { id, ...updates })
    return data.updateworkflowsCollection.records[0]
  },

  // Delete a workflow
  async delete(id: string) {
    await graphqlQuery(DELETE_WORKFLOW, { id })
  },

  // Subscribe to workflow changes in real-time
  subscribeToChanges(userId: string, callback: (workflow: Workflow) => void) {
    return subscribeToTable('workflows', `user_id=eq.${userId}`, callback)
  }
}

// Workflow execution operations (GraphQL)
export const executionOperations = {
  // Create a new execution
  async create(execution: Database['public']['Tables']['workflow_executions']['Insert']) {
    const data = await graphqlQuery(CREATE_EXECUTION, execution)
    return data.insertIntoworkflow_executionsCollection.records[0]
  },

  // Get executions for a workflow
  async getByWorkflowId(workflowId: string) {
    const data = await graphqlQuery(GET_WORKFLOW_EXECUTIONS, { workflowId })
    return data.workflow_executionsCollection.edges.map((edge: any) => edge.node)
  },

  // Update execution status
  async updateStatus(
    id: string, 
    status: 'running' | 'completed' | 'failed' | 'cancelled',
    errorMessage?: string,
    outputData?: any,
    executionLogs?: any
  ) {
    const updates: any = { 
      id,
      status,
      ...(status === 'completed' || status === 'failed' || status === 'cancelled' 
        ? { completed_at: new Date().toISOString() } 
        : {}
      )
    }
    
    if (errorMessage) updates.error_message = errorMessage
    if (outputData) updates.output_data = outputData
    if (executionLogs) updates.execution_logs = executionLogs

    const data = await graphqlQuery(UPDATE_EXECUTION_STATUS, updates)
    return data.updateworkflow_executionsCollection.records[0]
  },

  // Subscribe to execution changes in real-time
  subscribeToWorkflowExecutions(workflowId: string, callback: (execution: WorkflowExecution) => void) {
    return subscribeToTable('workflow_executions', `workflow_id=eq.${workflowId}`, callback)
  }
}

// Content operations (GraphQL)
export const contentOperations = {
  // Create new content
  async create(content: Database['public']['Tables']['content']['Insert']) {
    const data = await graphqlQuery(CREATE_CONTENT, content)
    return data.insertIntocontentCollection.records[0]
  },

  // Get all content for user
  async getAll(userId: string, filters?: { 
    contentType?: string
    workflowId?: string
    tags?: string[]
  }) {
    const variables: any = { userId }
    if (filters?.contentType) variables.contentType = filters.contentType
    if (filters?.workflowId) variables.workflowId = filters.workflowId
    // Note: Tag filtering would need to be done client-side or with a custom query
    
    const data = await graphqlQuery(GET_ALL_CONTENT, variables)
    let content = data.contentCollection.edges.map((edge: any) => edge.node)
    
    // Client-side tag filtering if needed
    if (filters?.tags && filters.tags.length > 0) {
      content = content.filter((c: any) => 
        filters.tags?.some(tag => c.tags?.includes(tag))
      )
    }
    
    return content
  },

  // Update content
  async update(id: string, updates: Database['public']['Tables']['content']['Update']) {
    const data = await graphqlQuery(UPDATE_CONTENT, { id, ...updates })
    return data.updatecontentCollection.records[0]
  },

  // Delete content
  async delete(id: string) {
    await graphqlQuery(DELETE_CONTENT, { id })
  }
}

// Pipedream integration operations (GraphQL)
export const pipedreamOperations = {
  // Create integration
  async create(integration: Database['public']['Tables']['pipedream_integrations']['Insert']) {
    const data = await graphqlQuery(CREATE_PIPEDREAM_INTEGRATION, integration)
    return data.insertIntopipedream_integrationsCollection.records[0]
  },

  // Get integration by workflow ID
  async getByWorkflowId(workflowId: string) {
    const data = await graphqlQuery(GET_PIPEDREAM_INTEGRATION, { workflowId })
    const integration = data.pipedream_integrationsCollection.edges[0]?.node
    if (!integration) throw new Error('Integration not found')
    return integration
  },

  // Update last sync time
  async updateLastSync(id: string) {
    const data = await graphqlQuery(UPDATE_PIPEDREAM_SYNC, { 
      id, 
      last_sync_at: new Date().toISOString() 
    })
    return data.updatepipedream_integrationsCollection.records[0]
  },

  // Toggle active status
  async toggleActive(id: string, isActive: boolean) {
    const data = await graphqlQuery(TOGGLE_PIPEDREAM_ACTIVE, { id, is_active: isActive })
    return data.updatepipedream_integrationsCollection.records[0]
  }
}

// Workflow step operations (GraphQL)
export const workflowStepOperations = {
  // Create a workflow step
  async create(step: Database['public']['Tables']['workflow_steps']['Insert']) {
    const data = await graphqlQuery(CREATE_WORKFLOW_STEP, step)
    return data.insertIntoworkflow_stepsCollection.records[0]
  },

  // Update a workflow step
  async update(id: string, updates: Database['public']['Tables']['workflow_steps']['Update']) {
    const data = await graphqlQuery(UPDATE_WORKFLOW_STEP, { id, ...updates })
    return data.updateworkflow_stepsCollection.records[0]
  },

  // Delete a workflow step
  async delete(id: string) {
    await graphqlQuery(DELETE_WORKFLOW_STEP, { id })
  }
}
