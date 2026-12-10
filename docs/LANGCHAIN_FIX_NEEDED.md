# LangChain Agent Fix Required

## Issue

The `lib/agents/langchain-orchestrator.ts` file uses deprecated LangChain imports that are not compatible with LangChain 1.0+.

### Problem Imports:
```typescript
// ❌ These don't exist in langchain 1.0+
import { AgentExecutor, createOpenAIFunctionsAgent, createReactAgent } from 'langchain/agents'
import { BufferMemory, ConversationSummaryMemory } from 'langchain/memory'
```

## Solution

**Option 1: Use LangGraph (Recommended)**

LangChain 1.0+ recommends using LangGraph for agent orchestration:

```typescript
import { createReactAgent } from "@langchain/langgraph/prebuilt"
// Note: This is a different createReactAgent from LangGraph, not the old one
```

**Option 2: Use @langchain/community**

Some agents/memory features moved to `@langchain/community`:

```typescript
import { BufferMemory } from "@langchain/community/stores/message/in_memory"
```

**Option 3: Simplify (Quick Fix)**

Remove agent orchestration and use direct LLM calls:
- Remove the langchain-orchestrator.ts file
- Update routes to use direct OpenAI/Anthropic clients via Portkey
- This is what the rest of the app already does

## Recommendation

Since the Pipedream integration is the priority and this agent orchestration file isn't currently being used in production (the app uses Portkey for AI calls), I recommend:

1. **Comment out or delete** `lib/agents/langchain-orchestrator.ts`
2. **Remove the route** `app/api/agents/[agentId]/stream/route.ts` if it exists
3. Continue using the working Portkey integration for AI features

## Implementation Status

✅ **Pipedream Integration**: Fully implemented and working  
⚠️ **LangChain Agent**: Needs migration to LangGraph or removal  

The Pipedream integration (which is the focus) is complete and ready to use. The LangChain agent issue is unrelated and can be fixed separately.
