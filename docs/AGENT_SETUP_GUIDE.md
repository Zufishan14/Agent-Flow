# Agent Orchestration Setup Guide

Quick guide to get started with the LangChain-powered agent orchestration system.

## 🚀 Quick Start

### 1. Install Dependencies
```bash
pnpm install
```

Dependencies installed:
- `langchain` - Core LangChain library
- `@langchain/core` - LangChain core types
- `@langchain/openai` - OpenAI integration
- `@langchain/anthropic` - Anthropic integration
- `@langchain/community` - Community tools
- `langsmith` - LangChain tracing (optional)

### 2. Run Database Migration
```bash
# Apply the agent orchestration tables migration
supabase db push

# Or if you're not using Supabase CLI, run manually:
# psql -h <host> -U postgres -d <database> -f supabase/migrations/002_create_agent_orchestration_tables.sql
```

This creates the following tables:
- `agent_runs` - Execution run tracking
- `agent_steps` - Step-by-step execution trace
- `agent_memory` - Conversation memory
- `agent_tool_calls` - Tool invocation tracking
- `agent_configs` - Agent orchestration configuration

### 3. Configure Environment Variables
```bash
# .env.local

# Required for LangChain orchestration
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...  # Optional, for Claude models

# Required for built-in tools
FAL_KEY=...                    # Image generation
TAVILY_API_KEY=...            # Web search

# Supabase (should already be configured)
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### 4. Create Your First Agent with Orchestration

Navigate to `/dashboard/agents` and create a new agent. Then visit the execute page:

```
/dashboard/agents/[agent-id]/execute
```

## 📁 File Structure

```
lib/
├── agents/
│   └── langchain-orchestrator.ts    # Main orchestration service
├── graphql/
│   └── agent-orchestration.ts       # GraphQL queries & mutations
└── supabase/
    └── graphql-client.ts            # GraphQL client

app/api/agents/[agentId]/
└── stream/
    └── route.ts                     # SSE streaming endpoint

components/dashboard/
└── agent-execution-interface.tsx    # UI component

supabase/migrations/
└── 002_create_agent_orchestration_tables.sql
```

## 🧪 Test the System

### 1. Using the UI
1. Go to `/dashboard/agents/[agent-id]/execute`
2. Enter a prompt like "What is the weather in Tokyo?"
3. Watch the real-time execution trace

### 2. Using the API
```bash
curl -X POST http://localhost:3000/api/agents/[agent-id]/stream \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "Search the web for latest AI news and summarize",
    "sessionId": "test-session-1"
  }'
```

### 3. Using GraphQL
```typescript
import { getAgentRuns, getAgentRunWithSteps } from '@/lib/graphql/agent-orchestration'

// Get recent runs
const runs = await getAgentRuns('agent-id', 10, 0)

// Get detailed run with steps
const run = await getAgentRunWithSteps('run-id')
```

## 🔧 Configure Agent Orchestration

Create or update agent configuration:

```typescript
import { upsertAgentConfig } from '@/lib/graphql/agent-orchestration'

await upsertAgentConfig({
  agent_id: 'your-agent-id',
  user_id: 'your-user-id',
  orchestration_type: 'langchain',
  agent_type: 'openai_functions',  // or 'react'
  memory_enabled: true,
  memory_type: 'buffer',           // or 'summary'
  memory_window: 10,
  max_iterations: 15,
  max_execution_time: 300000,      // 5 minutes
  enabled_tools: ['web_search', 'image_generation', 'calculator'],
  tool_choice: 'auto',
  streaming_enabled: true,
  verbose: false,
  return_intermediate_steps: true,
})
```

## 🛠 Available Tools

### Web Search
Searches the web using Exa API.
```typescript
// Tool is automatically available when enabled
// Usage: "Search for information about X"
```

### Image Generation
Generates images using fal.ai.
```typescript
// Tool is automatically available when enabled
// Usage: "Generate an image of a sunset"
```

### Calculator
Performs mathematical calculations.
```typescript
// Tool is automatically available when enabled
// Usage: "Calculate 2 + 2" or "What's the square root of 144?"
```

## 📊 Monitor Agent Executions

### View Run History
```typescript
import { getAgentRuns } from '@/lib/graphql/agent-orchestration'

const runs = await getAgentRuns('agent-id', 20, 0)
runs.forEach(run => {
  console.log(`Run ${run.id}: ${run.status}`)
  console.log(`Steps: ${run.total_steps}, Duration: ${run.duration_ms}ms`)
})
```

### Get Statistics
```typescript
import { getAgentRunStats } from '@/lib/graphql/agent-orchestration'

const stats = await getAgentRunStats('agent-id')
console.log(`Total runs: ${stats.total_runs}`)
console.log(`Success rate: ${(stats.completed_runs / stats.total_runs * 100).toFixed(1)}%`)
console.log(`Average duration: ${stats.avg_duration_ms}ms`)
```

### Real-time Monitoring
```typescript
import { supabaseAuth } from '@/lib/supabase/graphql-client'

// Subscribe to run updates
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

## 🔑 Agent Types

### OpenAI Functions (Recommended)
Best for GPT-4, GPT-4o, and similar models with native function calling.
```typescript
config: {
  agent_type: 'openai_functions',
}
```

### ReAct
Uses reasoning and acting pattern with explicit thought steps.
```typescript
config: {
  agent_type: 'react',
  verbose: true,  // See reasoning steps
}
```

## 🧠 Memory Types

### Buffer Memory
Stores recent messages (default).
```typescript
config: {
  memory_type: 'buffer',
  memory_window: 10,  // Keep last 10 messages
}
```

### Summary Memory
Summarizes conversation history using LLM.
```typescript
config: {
  memory_type: 'summary',
  // No memory_window needed
}
```

## 🎯 Common Use Cases

### Research Assistant
```typescript
const config = {
  agent_type: 'openai_functions',
  enabled_tools: ['web_search', 'calculator'],
  max_iterations: 15,
  memory_enabled: true,
}
```

### Creative Assistant
```typescript
const config = {
  agent_type: 'openai_functions',
  enabled_tools: ['image_generation', 'web_search'],
  max_iterations: 10,
  memory_enabled: true,
}
```

### Data Analysis Agent
```typescript
const config = {
  agent_type: 'react',
  enabled_tools: ['calculator', 'web_search'],
  max_iterations: 20,
  memory_enabled: true,
  verbose: true,
}
```

## 🐛 Troubleshooting

### Agent fails immediately
```bash
# Check API keys
echo $OPENAI_API_KEY
echo $ANTHROPIC_API_KEY

# Verify database tables exist
psql -c "SELECT * FROM agent_configs LIMIT 1;"
```

### SSE connection drops
```typescript
// Increase max_execution_time in config
config: {
  max_execution_time: 600000,  // 10 minutes
}
```

### Tools not working
```bash
# Check tool-specific API keys
echo $FAL_KEY          # For image generation
echo $TAVILY_API_KEY   # For web search

# Verify tools are enabled
SELECT * FROM agent_tools WHERE agent_id = 'your-agent-id';
```

### Out of memory errors
```typescript
// Use summary memory for long conversations
config: {
  memory_type: 'summary',
  max_iterations: 10,  // Reduce max iterations
}
```

## 📚 Next Steps

1. **Add Custom Tools**: Extend `LangChainOrchestrator.initializeTools()`
2. **Integrate Composio**: Add Composio actions as LangChain tools
3. **Add Vector Memory**: Implement RAG-based memory for knowledge retrieval
4. **Build Analytics**: Create dashboards using `getAgentRunStats()`
5. **Multi-Agent**: Orchestrate multiple agents for complex tasks

## 🔗 Resources

- [Full Documentation](./AGENT_ORCHESTRATION.md)
- [LangChain Docs](https://js.langchain.com/docs/)
- [Agent Types](https://js.langchain.com/docs/modules/agents/)
- [Tools Guide](https://js.langchain.com/docs/modules/agents/tools/)

## 💡 Tips

1. **Start Simple**: Begin with `openai_functions` agent type and basic tools
2. **Monitor Costs**: Track `total_tokens` in `agent_runs` table
3. **Set Limits**: Configure `max_iterations` and `max_execution_time` appropriately
4. **Use Streaming**: Always enable streaming for better UX
5. **Test Tools**: Verify each tool works independently before combining

## 🎉 You're Ready!

Your agent orchestration system is now set up. Navigate to `/dashboard/agents/[agent-id]/execute` to start building intelligent agents!
