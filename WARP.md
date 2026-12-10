# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

**AgentFlow** is an enterprise-ready AI platform built with Next.js 15, featuring chat interfaces, AI assistants, deep research capabilities, and extensive third-party integrations via Composio.

## Common Commands

### Development
```bash
# Start development server (http://localhost:3000)
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start

# Run linter
pnpm lint
```

### Package Manager
This project uses **pnpm** (not npm). Always use `pnpm` commands for dependency management.

## Architecture Overview

### Framework & Stack
- **Next.js 15** (App Router with React 19)
- **TypeScript** with strict mode enabled
- **Tailwind CSS 4** with shadcn/ui components (new-york style)
- **AI SDK** (@ai-sdk/react) for streaming AI responses
- **Vercel AI SDK** for LLM integrations

### Project Structure

```
app/
├── api/                    # API routes
│   ├── chat/              # Chat & AI generation endpoints
│   ├── integrations/      # Composio integration APIs
│   └── prompts/           # Prompt template management
├── dashboard/             # Main app interface (authenticated)
│   └── settings/          # Settings pages (workspace, preferences, etc.)
├── signin/                # Authentication pages
├── signup/
├── globals.css            # Global styles & CSS variables
├── layout.tsx             # Root layout with metadata
└── page.tsx               # Landing page (marketing site)

components/
├── dashboard/             # Dashboard-specific components
│   ├── chat-interface.tsx         # Main chat UI with markdown rendering
│   ├── agent-creation-form.tsx    # Agent builder
│   ├── integrations-content.tsx   # Third-party app integrations
│   └── prompt-library-content.tsx # Template management
├── ui/                    # shadcn/ui primitives (button, dialog, etc.)
└── [marketing components] # Landing page sections (hero, pricing, etc.)

lib/
├── composio-client.ts     # Composio API client for OAuth & actions
├── composio-actions.ts    # Predefined actions for integrated apps
├── chat-storage.ts        # LocalStorage utilities for chat history
├── prompt-templates.ts    # Built-in prompt templates with variables
├── tools/
│   ├── web-search.ts      # Tavily API integration (fallback to DuckDuckGo)
│   ├── image-generation.ts # fal.ai image generation
│   └── file-analysis.ts   # File upload parsing
└── utils.ts               # Tailwind cn() helper
```

### Key Architectural Patterns

#### 1. **AI Chat System**
- Streaming responses via Vercel AI SDK's `streamText()`
- Tool integration: web search (Tavily), deep research, image generation (fal.ai)
- Custom markdown renderer in `chat-interface.tsx`
- Chat history stored in browser localStorage (see `lib/chat-storage.ts`)

#### 2. **Integration Platform (Composio)**
- OAuth flow handled by `ComposioClient` class
- 15+ pre-configured integrations (Slack, Jira, Gmail, Notion, etc.)
- Actions/tools dynamically loaded per integration
- API endpoints: `/api/integrations/connect`, `/api/integrations/list`, `/api/integrations/disconnect`

#### 3. **Prompt Template System**
- Variable substitution with `{{variable}}` syntax
- Built-in templates in 8 categories (Development, Communication, Productivity, etc.)
- Custom template creation and folder organization
- API routes: `/api/prompts`, `/api/prompts/templates`, `/api/prompts/folders`

#### 4. **Component System**
- shadcn/ui with "new-york" style preset
- Path aliases: `@/components`, `@/lib`, `@/hooks`
- All UI components use `cn()` utility for className merging
- Icons via lucide-react

### Configuration

#### TypeScript
- Path mapping: `@/*` → `./`
- Strict mode enabled
- ES6 target, ESNext modules

#### Next.js
- ESLint and TypeScript errors ignored during builds (see `next.config.mjs`)
- Image optimization disabled
- Max API duration: 60s (`maxDuration` export in route handlers)

#### Environment Variables Required
```bash
# AI & Tools
FAL_KEY=                    # fal.ai for image generation
TAVILY_API_KEY=             # Web search & deep research

# Integrations
COMPOSIO_API_KEY=           # Third-party app integrations
```

### Development Guidelines

#### Adding New Integrations
1. Add app definition to `AVAILABLE_APPS` in `lib/composio-client.ts`
2. Define actions in `COMPOSIO_ACTIONS` in `lib/composio-actions.ts`
3. Add logo to `/public/integrations/`
4. Test OAuth flow via dashboard settings → integrations

#### Creating API Routes
- Use App Router convention: `app/api/[name]/route.ts`
- Export HTTP methods as async functions (GET, POST, etc.)
- Set `export const maxDuration = 60` for long-running operations
- Handle errors gracefully and return JSON responses

#### Working with Chat
- Messages are typed as `{role: "user" | "assistant", content: string}`
- Tool results are injected into the prompt before sending to LLM
- Markdown rendering happens client-side in `renderMarkdown()`
- LocalStorage key: `agentflow_chats`

#### Styling Conventions
- Use Tailwind utility classes
- Custom colors defined via CSS variables in `globals.css`
- Dark mode support via `next-themes`
- Component variants via `class-variance-authority`

### Common Patterns

**Composio API Calls:**
```typescript
const client = new ComposioClient(process.env.COMPOSIO_API_KEY)
const connections = await client.getConnections(entityId)
```

**Streaming AI Responses:**
```typescript
import { streamText } from "ai"

const result = await streamText({
  model: ...,
  messages: enhancedMessages,
  system: SYSTEM_PROMPT,
})
```

**LocalStorage Chat Management:**
```typescript
import { saveChat, getAllChats, deleteChat } from "@/lib/chat-storage"

const chat: Chat = { id, title, model, messages, ... }
saveChat(chat)
```

### Testing
No test framework is currently configured. Consider adding Vitest for unit tests and Playwright for E2E tests.

### Deployment
Built for Vercel deployment with serverless functions. Ensure all environment variables are set in Vercel dashboard.
