import { graphqlQuery } from '@/lib/supabase/graphql-client'

// GraphQL Types
export interface AgentRun {
  id: string
  agent_id: string
  user_id: string
  workspace_id?: string
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  input: any
  output?: any
  error?: any
  model?: string
  total_tokens: number
  total_steps: number
  duration_ms?: number
  started_at?: string
  completed_at?: string
  created_at: string
  updated_at: string
  metadata?: any
}

export interface AgentStep {
  id: string
  run_id: string
  step_number: number
  step_type: 'thought' | 'tool_call' | 'tool_response' | 'observation' | 'answer'
  content?: string
  tool_name?: string
  tool_input?: any
  tool_output?: any
  status: 'pending' | 'running' | 'completed' | 'failed'
  error?: string
  tokens_used: number
  duration_ms?: number
  started_at?: string
  completed_at?: string
  created_at: string
  metadata?: any
}

export interface AgentConfig {
  id: string
  agent_id: string
  user_id: string
  orchestration_type: 'langchain' | 'autogen' | 'custom'
  agent_type: 'openai_functions' | 'react' | 'conversational' | 'structured_chat'
  memory_enabled: boolean
  memory_type: 'buffer' | 'summary' | 'knowledge_graph' | 'vector'
  memory_window: number
  max_iterations: number
  max_execution_time: number
  early_stopping_method: 'force' | 'generate'
  enabled_tools: string[]
  tool_choice: 'auto' | 'required' | 'none'
  streaming_enabled: boolean
  verbose: boolean
  return_intermediate_steps: boolean
  created_at: string
  updated_at: string
  config?: any
}

// GraphQL Queries
export const AGENT_RUN_QUERIES = {
  // Get all runs for an agent
  getAgentRuns: `
    query GetAgentRuns($agentId: UUID!, $limit: Int = 10, $offset: Int = 0) {
      agent_runsCollection(
        filter: { agent_id: { eq: $agentId } }
        orderBy: { created_at: DescNullsLast }
        first: $limit
        offset: $offset
      ) {
        edges {
          node {
            id
            agent_id
            user_id
            workspace_id
            status
            input
            output
            error
            model
            total_tokens
            total_steps
            duration_ms
            started_at
            completed_at
            created_at
            updated_at
            metadata
          }
        }
        pageInfo {
          hasNextPage
          hasPreviousPage
        }
      }
    }
  `,

  // Get a specific run with steps
  getAgentRunWithSteps: `
    query GetAgentRunWithSteps($runId: UUID!) {
      agent_runsCollection(filter: { id: { eq: $runId } }) {
        edges {
          node {
            id
            agent_id
            user_id
            status
            input
            output
            error
            model
            total_tokens
            total_steps
            duration_ms
            started_at
            completed_at
            created_at
            agent_stepsCollection(orderBy: { step_number: AscNullsLast }) {
              edges {
                node {
                  id
                  step_number
                  step_type
                  content
                  tool_name
                  tool_input
                  tool_output
                  status
                  error
                  tokens_used
                  duration_ms
                  started_at
                  completed_at
                  created_at
                }
              }
            }
          }
        }
      }
    }
  `,

  // Get agent config
  getAgentConfig: `
    query GetAgentConfig($agentId: UUID!) {
      agent_configsCollection(filter: { agent_id: { eq: $agentId } }) {
        edges {
          node {
            id
            agent_id
            user_id
            orchestration_type
            agent_type
            memory_enabled
            memory_type
            memory_window
            max_iterations
            max_execution_time
            early_stopping_method
            enabled_tools
            tool_choice
            streaming_enabled
            verbose
            return_intermediate_steps
            created_at
            updated_at
            config
          }
        }
      }
    }
  `,

  // Get run statistics
  getRunStats: `
    query GetRunStats($agentId: UUID!) {
      get_agent_run_stats(p_agent_id: $agentId) {
        total_runs
        completed_runs
        failed_runs
        avg_duration_ms
        total_tokens
      }
    }
  `,
}

// GraphQL Mutations
export const AGENT_RUN_MUTATIONS = {
  // Create a new agent run
  createAgentRun: `
    mutation CreateAgentRun($input: agent_runsInsertInput!) {
      insertIntoagent_runsCollection(objects: [$input]) {
        records {
          id
          agent_id
          user_id
          workspace_id
          status
          input
          created_at
        }
      }
    }
  `,

  // Update agent run
  updateAgentRun: `
    mutation UpdateAgentRun($id: UUID!, $set: agent_runsUpdateInput!) {
      updateagent_runsCollection(filter: { id: { eq: $id } }, set: $set) {
        records {
          id
          status
          output
          error
          total_tokens
          total_steps
          duration_ms
          completed_at
          updated_at
        }
      }
    }
  `,

  // Create agent step
  createAgentStep: `
    mutation CreateAgentStep($input: agent_stepsInsertInput!) {
      insertIntoagent_stepsCollection(objects: [$input]) {
        records {
          id
          run_id
          step_number
          step_type
          content
          tool_name
          status
          created_at
        }
      }
    }
  `,

  // Update agent step
  updateAgentStep: `
    mutation UpdateAgentStep($id: UUID!, $set: agent_stepsUpdateInput!) {
      updateagent_stepsCollection(filter: { id: { eq: $id } }, set: $set) {
        records {
          id
          step_number
          status
          tool_output
          error
          tokens_used
          duration_ms
          completed_at
        }
      }
    }
  `,

  // Create or update agent config
  upsertAgentConfig: `
    mutation UpsertAgentConfig($input: agent_configsInsertInput!) {
      insertIntoagent_configsCollection(
        objects: [$input]
        onConflict: { constraint: agent_configs_agent_id_key, update: [
          orchestration_type
          agent_type
          memory_enabled
          memory_type
          memory_window
          max_iterations
          max_execution_time
          enabled_tools
          tool_choice
          streaming_enabled
          verbose
          config
        ]}
      ) {
        records {
          id
          agent_id
          orchestration_type
          agent_type
          created_at
          updated_at
        }
      }
    }
  `,

  // Create tool call
  createToolCall: `
    mutation CreateToolCall($input: agent_tool_callsInsertInput!) {
      insertIntoagent_tool_callsCollection(objects: [$input]) {
        records {
          id
          step_id
          run_id
          tool_name
          tool_input
          status
          created_at
        }
      }
    }
  `,
}

// Helper functions
export async function createAgentRun(data: {
  agent_id: string
  user_id: string
  workspace_id?: string
  input: any
  model?: string
}) {
  const result = await graphqlQuery(AGENT_RUN_MUTATIONS.createAgentRun, {
    input: {
      ...data,
      status: 'pending',
      total_tokens: 0,
      total_steps: 0,
    },
  })
  return result.insertIntoagent_runsCollection.records[0]
}

export async function updateAgentRun(
  id: string,
  data: Partial<Omit<AgentRun, 'id' | 'agent_id' | 'user_id' | 'created_at'>>
) {
  const result = await graphqlQuery(AGENT_RUN_MUTATIONS.updateAgentRun, {
    id,
    set: data,
  })
  return result.updateagent_runsCollection.records[0]
}

export async function createAgentStep(data: {
  run_id: string
  step_number: number
  step_type: AgentStep['step_type']
  content?: string
  tool_name?: string
  tool_input?: any
}) {
  const result = await graphqlQuery(AGENT_RUN_MUTATIONS.createAgentStep, {
    input: {
      ...data,
      status: 'pending',
      tokens_used: 0,
    },
  })
  return result.insertIntoagent_stepsCollection.records[0]
}

export async function updateAgentStep(
  id: string,
  data: Partial<Omit<AgentStep, 'id' | 'run_id' | 'step_number' | 'created_at'>>
) {
  const result = await graphqlQuery(AGENT_RUN_MUTATIONS.updateAgentStep, {
    id,
    set: data,
  })
  return result.updateagent_stepsCollection.records[0]
}

export async function getAgentRuns(agentId: string, limit = 10, offset = 0) {
  const result = await graphqlQuery(AGENT_RUN_QUERIES.getAgentRuns, {
    agentId,
    limit,
    offset,
  })
  return result.agent_runsCollection.edges.map((e: any) => e.node)
}

export async function getAgentRunWithSteps(runId: string) {
  const result = await graphqlQuery(AGENT_RUN_QUERIES.getAgentRunWithSteps, {
    runId,
  })
  const run = result.agent_runsCollection.edges[0]?.node
  if (!run) return null

  return {
    ...run,
    steps: run.agent_stepsCollection.edges.map((e: any) => e.node),
  }
}

export async function getAgentConfig(agentId: string) {
  const result = await graphqlQuery(AGENT_RUN_QUERIES.getAgentConfig, {
    agentId,
  })
  return result.agent_configsCollection.edges[0]?.node || null
}

export async function upsertAgentConfig(data: Omit<AgentConfig, 'id' | 'created_at' | 'updated_at'>) {
  const result = await graphqlQuery(AGENT_RUN_MUTATIONS.upsertAgentConfig, {
    input: data,
  })
  return result.insertIntoagent_configsCollection.records[0]
}

export async function getAgentRunStats(agentId: string) {
  const result = await graphqlQuery(AGENT_RUN_QUERIES.getRunStats, {
    agentId,
  })
  return result.get_agent_run_stats[0] || null
}
