# Agent Orchestration Quick Reference

## 🎯 Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                      Frontend (React)                    │
│  ┌──────────────────────────────────────────────────┐  │
│  │  AgentExecutionInterface Component               │  │
│  │  - Real-time SSE streaming                       │  │
│  │  - Step-by-step visualization                    │  │
│  │  - Tool call monitoring                          │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                           ↕ SSE
┌─────────────────────────────────────────────────────────┐
│              API Layer (Next.js API Routes)              │
│  /api/agents/[id]/stream - SSE streaming endpoint       │
└─────────────────────────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────┐
│        Orchestration Layer (LangChain)                   │
│  ┌──────────────────────────────────────────────────┐  │
│  │  LangChainOrchestrator                           │  │
│  │  - Agent initialization (OpenAI/ReAct)           │  │
│  │  - Tool management                               │  │
│  │  - Memory (buffer/summary)                       │  │
│  │  - Streaming execution                           │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────┐
│         Data Layer (Supabase + GraphQL)                  │
│  - agent_runs: execution tracking                        │
│  - agent_steps: step-by-step trace                      │
│  - agent_configs: orchestration config                  │
│  - agent_memory: conversation history                   │
│  - agent_tool_calls: tool invocations                   │
└─────────────────────────────────────────────────────────┘
```

## 📦 Key Files

| File | Purpose |
|------|---------|
| `lib/agents/langchain-orchestrator.ts` | Main orchestration service |
| `lib/graphql/agent-orchestration.ts` | GraphQL queries & mutations |
| `app/api/agents/[agentId]/stream/route.ts` | SSE streaming endpoint |
| `components/dashboard/agent-execution-interface.tsx` | Execution UI |
| `supabase/migrations/002_create_agent_orchestration_tables.sql` | Database schema |

## 🔌 API Usage

### Start Streaming Execution
```bash
curl -X POST http://localhost:3000/api/agents/AGENT_ID/stream \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Search for AI news", "sessionId": "123"}'
```

### GraphQL Queries
```typescript
import { 
  getAgentRuns, 
  getAgentRunWithSteps, 
  getAgentRunStats 
} from '@/lib/graphql/agent-orchestration'

// Get runs
const runs = await getAgentRuns('agent-id')

// Get run details
const run = await getAgentRunWithSteps('run-id')

// Get stats
const stats = await getAgentRunStats('agent-id')
```

## 🛠 Tools

| Tool | Purpose | API Key Required |
|------|---------|------------------|
| `web_search` | Semantic web search | `TAVILY_API_KEY` |
| `generate_image` | AI image generation | `FAL_KEY` |
| `calculator` | Math calculations | None |

## 🧠 Memory Types

| Type | Use Case | Token Usage |
|------|----------|-------------|
| `buffer` | Short conversations | Low |
| `summary` | Long conversations | Medium |
| `vector` | RAG/knowledge retrieval | High |

## ⚙️ Agent Types

| Type | Best For | Models |
|------|----------|--------|
| `openai_functions` | Modern OpenAI models | GPT-4, GPT-4o |
| `react` | Explicit reasoning | All models |
| `conversational` | Chat interfaces | All models |

## 🎛 Configuration Presets

### Research Agent
```typescript
{
  agent_type: 'openai_functions',
  enabled_tools: ['web_search', 'calculator'],
  max_iterations: 15,
  memory_type: 'buffer',
  memory_window: 10
}
```

### Creative Agent
```typescript
{
  agent_type: 'openai_functions',
  enabled_tools: ['image_generation', 'web_search'],
  max_iterations: 10,
  memory_type: 'summary'
}
```

### Analysis Agent
```typescript
{
  agent_type: 'react',
  enabled_tools: ['calculator', 'web_search'],
  max_iterations: 20,
  memory_type: 'buffer',
  verbose: true
}
```

## 📊 Event Types (SSE)

| Event | Description | When Emitted |
|-------|-------------|--------------|
| `status` | Execution status | Start, completion, error |
| `thought` | Agent reasoning | Before tool call |
| `tool_call` | Tool invocation | When calling tool |
| `tool_response` | Tool result | After tool execution |
| `observation` | Agent reflection | After tool response |
| `answer` | Final response | End of execution |
| `error` | Error details | On failure |

## 🗄️ Database Schema

### agent_runs
```sql
id, agent_id, user_id, workspace_id, status,
input, output, error, model, total_tokens,
total_steps, duration_ms, started_at, 
completed_at, created_at, updated_at, metadata
```

### agent_steps
```sql
id, run_id, step_number, step_type, content,
tool_name, tool_input, tool_output, status,
error, tokens_used, duration_ms, started_at,
completed_at, created_at, metadata
```

### agent_configs
```sql
id, agent_id, user_id, orchestration_type,
agent_type, memory_enabled, memory_type,
memory_window, max_iterations, max_execution_time,
enabled_tools, tool_choice, streaming_enabled,
verbose, return_intermediate_steps, config
```

## 🔍 Monitoring Queries

### Get Recent Runs
```sql
SELECT * FROM agent_runs 
WHERE agent_id = 'xxx' 
ORDER BY created_at DESC 
LIMIT 10;
```

### Calculate Success Rate
```sql
SELECT 
  COUNT(*) FILTER (WHERE status = 'completed') * 100.0 / COUNT(*) as success_rate
FROM agent_runs 
WHERE agent_id = 'xxx';
```

### Average Execution Time
```sql
SELECT AVG(duration_ms) as avg_duration 
FROM agent_runs 
WHERE agent_id = 'xxx' 
AND status = 'completed';
```

### Tool Usage Stats
```sql
SELECT tool_name, COUNT(*) as usage_count
FROM agent_tool_calls
WHERE run_id IN (
  SELECT id FROM agent_runs WHERE agent_id = 'xxx'
)
GROUP BY tool_name
ORDER BY usage_count DESC;
```

## 🚀 Performance Tips

1. **Streaming**: Always enabled for real-time feedback
2. **Max Iterations**: Start with 10, increase as needed
3. **Timeout**: 300s default, adjust based on use case
4. **Memory Window**: 10 messages for buffer memory
5. **Tool Selection**: Only enable needed tools

## 🐛 Common Issues

| Issue | Solution |
|-------|----------|
| Agent fails immediately | Check `OPENAI_API_KEY` |
| SSE disconnects | Increase `max_execution_time` |
| Tools not working | Verify tool-specific API keys |
| Out of memory | Use `summary` memory type |
| Infinite loops | Set lower `max_iterations` |

## 📈 Metrics to Track

- **Total Runs**: Track usage trends
- **Success Rate**: Monitor reliability
- **Avg Duration**: Optimize performance
- **Token Usage**: Control costs
- **Tool Usage**: Identify popular tools
- **Error Rate**: Find issues early

## 🔗 Quick Links

- [Full Documentation](./AGENT_ORCHESTRATION.md)
- [Setup Guide](./AGENT_SETUP_GUIDE.md)
- [LangChain Docs](https://js.langchain.com/docs/)
- [Supabase Docs](https://supabase.com/docs)

## 💡 Code Snippets

### Execute Agent (Non-Streaming)
```typescript
const orchestrator = new LangChainOrchestrator({...})
const result = await orchestrator.execute('prompt')
console.log(result.output)
```

### Execute Agent (Streaming)
```typescript
for await (const event of orchestrator.executeStreaming('prompt')) {
  console.log(event.type, event.data)
}
```

### Subscribe to Realtime Updates
```typescript
supabaseAuth
  .channel('agent-runs')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'agent_runs',
    filter: `agent_id=eq.${agentId}`,
  }, console.log)
  .subscribe()
```

### Create Agent Config
```typescript
await upsertAgentConfig({
  agent_id: 'id',
  user_id: 'user',
  orchestration_type: 'langchain',
  agent_type: 'openai_functions',
  enabled_tools: ['web_search'],
  streaming_enabled: true,
})
```

## 🎓 Learning Path

1. ✅ Read AGENT_SETUP_GUIDE.md
2. ✅ Run database migrations
3. ✅ Create first agent in UI
4. ✅ Test with simple prompt
5. ✅ Enable tools one by one
6. ✅ Try different agent types
7. ✅ Monitor with GraphQL
8. ✅ Build custom tools
9. ✅ Optimize configurations
10. ✅ Deploy to production

---

**Need help?** Check the full documentation in `AGENT_ORCHESTRATION.md`
