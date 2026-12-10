# Agent Orchestration System

This document describes the agent orchestration system built with **LangChain** and **SSE-based streaming** for real-time agent execution updates.

## Overview

The agent orchestration system provides:
- **LangChain-based agent execution** with support for OpenAI Functions and ReAct agents
- **Server-Sent Events (SSE) streaming** for real-time execution updates
- **GraphQL API** for agent run management and tracking
- **Database persistence** of agent runs, steps, and tool calls
- **Built-in tools**: web search, image generation, calculator
- **Memory management** with buffer and summary memory types
- **Real-time UI** with execution trace visualization

## Architecture

### Components

1. **Database Layer** (`supabase/migrations/002_create_agent_orchestration_tables.sql`)
   - `agent_runs`: Tracks agent execution runs
   - `agent_steps`: Individual steps within a run
   - `agent_memory`: Conversation history
   - `agent_tool_calls`: Detailed tool invocation tracking
   - `agent_configs`: Agent-specific configuration

2. **GraphQL Layer** (`lib/graphql/agent-orchestration.ts`)
   - Queries for fetching runs, steps, and stats
   - Mutations for creating/updating runs and steps
   - Helper functions for common operations

3. **Orchestration Service** (`lib/agents/langchain-orchestrator.ts`)
   - LangChain agent initialization
   - Tool registration and management
   - Memory management (buffer/summary)
   - Streaming execution with step-by-step updates

4. **SSE API Endpoint** (`app/api/agents/[agentId]/stream/route.ts`)
   - Server-Sent Events for real-time streaming
   - Database persistence of execution state
   - Error handling and recovery

5. **UI Components** (`components/dashboard/agent-execution-interface.tsx`)
   - Real-time execution visualization
   - Step-by-step trace display
   - Tool call monitoring

## Database Schema

### agent_runs
Tracks individual agent execution runs.

```sql
- id: uuid
- agent_id: uuid
- user_id: uuid
- workspace_id: uuid
- status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
- input: jsonb
- output: jsonb
- error: jsonb
- model: text
- total_tokens: integer
- total_steps: integer
- duration_ms: integer
- started_at: timestamp
- completed_at: timestamp
- created_at: timestamp
- updated_at: timestamp
- metadata: jsonb
```

### agent_steps
Individual steps within an agent run.

```sql
- id: uuid
- run_id: uuid (foreign key to agent_runs)
- step_number: integer
- step_type: 'thought' | 'tool_call' | 'tool_response' | 'observation' | 'answer'
- content: text
- tool_name: text
- tool_input: jsonb
- tool_output: jsonb
- status: 'pending' | 'running' | 'completed' | 'failed'
- error: text
- tokens_used: integer
- duration_ms: integer
- started_at: timestamp
- completed_at: timestamp
- created_at: timestamp
- metadata: jsonb
```

### agent_configs
Agent-specific orchestration configuration.

```sql
- id: uuid
- agent_id: uuid (unique)
- user_id: uuid
- orchestration_type: 'langchain' | 'autogen' | 'custom'
- agent_type: 'openai_functions' | 'react' | 'conversational' | 'structured_chat'
- memory_enabled: boolean
- memory_type: 'buffer' | 'summary' | 'knowledge_graph' | 'vector'
- memory_window: integer
- max_iterations: integer
- max_execution_time: integer
- early_stopping_method: 'force' | 'generate'
- enabled_tools: text[]
- tool_choice: 'auto' | 'required' | 'none'
- streaming_enabled: boolean
- verbose: boolean
- return_intermediate_steps: boolean
- created_at: timestamp
- updated_at: timestamp
- config: jsonb
```

## GraphQL API

### Queries

#### Get Agent Runs
```graphql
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
        status
        input
        output
        total_tokens
        total_steps
        duration_ms
        created_at
      }
    }
  }
}
```

#### Get Run with Steps
```graphql
query GetAgentRunWithSteps($runId: UUID!) {
  agent_runsCollection(filter: { id: { eq: $runId } }) {
    edges {
      node {
        id
        status
        input
        output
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
            }
          }
        }
      }
    }
  }
}
```

### Mutations

#### Create Agent Run
```graphql
mutation CreateAgentRun($input: agent_runsInsertInput!) {
  insertIntoagent_runsCollection(objects: [$input]) {
    records {
      id
      agent_id
      status
      created_at
    }
  }
}
```

## LangChain Orchestration

### Agent Types

#### OpenAI Functions Agent (Default)
Best for modern OpenAI models (GPT-4, GPT-4o) with native function calling support.

```typescript
const orchestrator = new LangChainOrchestrator({
  agentId: 'agent-id',
  userId: 'user-id',
  model: 'gpt-4o',
  instructions: 'You are a helpful assistant...',
  config: {
    agent_type: 'openai_functions',
    max_iterations: 10,
    streaming_enabled: true,
    // ...
  },
  enabledTools: ['web_search', 'image_generation'],
})
```

#### ReAct Agent
Uses the ReAct (Reasoning + Acting) pattern for explicit reasoning steps.

```typescript
config: {
  agent_type: 'react',
  verbose: true,
  return_intermediate_steps: true,
  // ...
}
```

### Built-in Tools

#### Web Search
Uses Exa API for semantic web search.

```typescript
{
  name: 'web_search',
  description: 'Search the web for current information',
  parameters: {
    query: string,
    numResults?: number (default: 5)
  }
}
```

#### Image Generation
Uses fal.ai for image generation.

```typescript
{
  name: 'generate_image',
  description: 'Generate an image from text',
  parameters: {
    prompt: string,
    aspectRatio?: 'square' | 'portrait' | 'landscape'
  }
}
```

#### Calculator
Safe mathematical expression evaluation.

```typescript
{
  name: 'calculator',
  description: 'Perform mathematical calculations',
  parameters: {
    expression: string
  }
}
```

### Memory Types

#### Buffer Memory
Stores recent conversation history up to a window size.

```typescript
config: {
  memory_enabled: true,
  memory_type: 'buffer',
  memory_window: 10,
}
```

#### Summary Memory
Progressively summarizes conversation history using LLM.

```typescript
config: {
  memory_enabled: true,
  memory_type: 'summary',
}
```

## SSE Streaming API

### Endpoint
```
POST /api/agents/{agentId}/stream
```

### Request Body
```json
{
  "prompt": "What's the weather in San Francisco?",
  "sessionId": "session_123456"
}
```

### Response Format
Server-Sent Events with the following event types:

#### Status Event
```json
{
  "type": "status",
  "data": {
    "status": "running",
    "message": "Agent execution started"
  },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

#### Thought Event
```json
{
  "type": "thought",
  "data": {
    "thought": "I need to search the web for current weather information",
    "action": "web_search",
    "actionInput": { "query": "San Francisco weather" }
  },
  "stepNumber": 1,
  "timestamp": "2024-01-01T00:00:01.000Z"
}
```

#### Tool Call Event
```json
{
  "type": "tool_call",
  "data": {
    "toolName": "web_search",
    "toolInput": { "query": "San Francisco weather", "numResults": 5 }
  },
  "stepNumber": 1,
  "timestamp": "2024-01-01T00:00:01.500Z"
}
```

#### Tool Response Event
```json
{
  "type": "tool_response",
  "data": {
    "toolOutput": "[{\"title\": \"Weather\", \"snippet\": \"...\"}]"
  },
  "stepNumber": 1,
  "timestamp": "2024-01-01T00:00:02.000Z"
}
```

#### Answer Event
```json
{
  "type": "answer",
  "data": {
    "answer": "The weather in San Francisco is...",
    "totalSteps": 2,
    "durationMs": 3500
  },
  "stepNumber": 2,
  "timestamp": "2024-01-01T00:00:03.000Z"
}
```

#### Error Event
```json
{
  "type": "error",
  "data": {
    "error": "Tool execution failed",
    "stack": "Error stack trace..."
  },
  "timestamp": "2024-01-01T00:00:03.000Z"
}
```

## Frontend Integration

### Using the Execution Interface

```tsx
import { AgentExecutionInterface } from '@/components/dashboard/agent-execution-interface'

function AgentPage({ agentId }: { agentId: string }) {
  return (
    <AgentExecutionInterface
      agentId={agentId}
      agentName="My Agent"
    />
  )
}
```

### Consuming SSE Stream

```typescript
const response = await fetch(`/api/agents/${agentId}/stream`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ prompt, sessionId }),
})

const reader = response.body?.getReader()
const decoder = new TextDecoder()

while (true) {
  const { done, value } = await reader.read()
  if (done) break

  const chunk = decoder.decode(value, { stream: true })
  const lines = chunk.split('\n')

  for (const line of lines) {
    if (line.startsWith('data: ')) {
      const data = line.slice(6)
      if (data === '[DONE]') break

      const event = JSON.parse(data)
      // Handle event...
    }
  }
}
```

## Usage Examples

### Basic Agent Execution

```typescript
const orchestrator = new LangChainOrchestrator({
  agentId: 'agent-123',
  userId: 'user-456',
  model: 'gpt-4o',
  instructions: 'You are a helpful research assistant.',
  config: defaultConfig,
  enabledTools: ['web_search', 'calculator'],
})

// Non-streaming execution
const result = await orchestrator.execute('What is 2+2?')
console.log(result.output) // "4"

// Streaming execution
for await (const event of orchestrator.executeStreaming('Research AI agents')) {
  console.log(event.type, event.data)
}
```

### GraphQL Queries

```typescript
import { getAgentRuns, getAgentRunWithSteps, getAgentRunStats } from '@/lib/graphql/agent-orchestration'

// Get recent runs
const runs = await getAgentRuns('agent-123', 10, 0)

// Get run details with steps
const runDetails = await getAgentRunWithSteps('run-456')

// Get statistics
const stats = await getAgentRunStats('agent-123')
console.log(`Total runs: ${stats.total_runs}`)
console.log(`Success rate: ${stats.completed_runs / stats.total_runs * 100}%`)
```

## Configuration

### Environment Variables

```bash
# Required for LangChain
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Required for tools
FAL_KEY=...              # Image generation
TAVILY_API_KEY=...       # Web search (via Exa fallback)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### Default Agent Config

```typescript
{
  orchestration_type: 'langchain',
  agent_type: 'openai_functions',
  memory_enabled: true,
  memory_type: 'buffer',
  memory_window: 10,
  max_iterations: 10,
  max_execution_time: 300000, // 5 minutes
  early_stopping_method: 'force',
  enabled_tools: [],
  tool_choice: 'auto',
  streaming_enabled: true,
  verbose: false,
  return_intermediate_steps: true,
}
```

## Database Migration

Apply the migration to create the required tables:

```bash
# Using Supabase CLI
supabase db push

# Or manually run the SQL file
psql -h your-db-host -U postgres -d your-db -f supabase/migrations/002_create_agent_orchestration_tables.sql
```

## Monitoring and Analytics

### Run Statistics
Use the `get_agent_run_stats` function to get aggregated statistics:

```sql
SELECT * FROM get_agent_run_stats('agent-id');
```

Returns:
- `total_runs`: Total number of executions
- `completed_runs`: Successfully completed runs
- `failed_runs`: Failed executions
- `avg_duration_ms`: Average execution time
- `total_tokens`: Total tokens used

### Real-time Updates
Subscribe to database changes using Supabase Realtime:

```typescript
import { supabaseAuth } from '@/lib/supabase/graphql-client'

const channel = supabaseAuth
  .channel('agent-runs')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'agent_runs',
    filter: `agent_id=eq.${agentId}`,
  }, (payload) => {
    console.log('Run updated:', payload.new)
  })
  .subscribe()
```

## Performance Considerations

1. **Streaming**: Always use streaming for long-running agents to provide real-time feedback
2. **Max Iterations**: Set appropriate limits to prevent infinite loops
3. **Timeout**: Configure `max_execution_time` based on expected execution duration
4. **Memory**: Use summary memory for long conversations to reduce token usage
5. **Database**: Index on `agent_id`, `user_id`, and `created_at` for fast queries

## Troubleshooting

### Agent Not Executing
- Check that API keys (OPENAI_API_KEY, etc.) are set
- Verify agent configuration exists in database
- Check browser console for SSE connection errors

### Tools Not Working
- Verify tool-specific API keys are configured
- Check that tools are enabled in `agent_tools` table
- Review tool execution logs in `agent_steps` table

### Streaming Interrupted
- Check network stability
- Verify `max_execution_time` hasn't been exceeded
- Review server logs for errors

## Future Enhancements

- [ ] Vector memory for RAG-based agents
- [ ] Custom tool integration via API
- [ ] Multi-agent collaboration
- [ ] Agent marketplace with templates
- [ ] Advanced analytics dashboard
- [ ] Cost tracking per run
- [ ] Agent versioning and A/B testing
