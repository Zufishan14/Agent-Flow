# AgentFlow - AI Agent Platform

Enterprise-ready AI platform for teams. Chat with AI assistants, create custom agents, automate workflows, and build knowledge bases.

## 🚀 Features

- **AI Chat** - Multi-model support via Portkey AI Gateway
- **Agent Orchestration** - LangChain-powered agents with SSE streaming and real-time execution tracking
- **Custom Agents** - Create AI assistants with tools and instructions
- **Workflow Automation** - Pipedream integration for 2000+ apps
- **Knowledge Base** - File upload with RAG (Retrieval-Augmented Generation)
- **Real-time Sync** - Live updates via Supabase Realtime
- **Workspace Collaboration** - Multi-user teams with role-based access

## 🛠️ Tech Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend:** Supabase (Auth, Database, Storage, Realtime, GraphQL)
- **AI:** Portkey AI Gateway, Anthropic Claude, OpenAI, Google Gemini
- **Agent Orchestration:** LangChain, OpenAI Functions, ReAct agents
- **Integrations:** Pipedream workflows, EXA search, Fal.ai images
- **Streaming:** Server-Sent Events (SSE) for real-time agent execution

## 📋 Prerequisites

- Node.js 18+ and pnpm
- Supabase account and project
- Portkey account (optional, for multi-model support)
- Pipedream account (optional, for workflows)

## ⚡ Quick Start

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Environment Variables

Create `.env.local`:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Portkey (Optional)
PORTKEY_API_KEY=your-portkey-key
PORTKEY_VIRTUAL_KEY_ANTHROPIC=your-anthropic-key
PORTKEY_VIRTUAL_KEY_OPENAI=your-openai-key

# Pipedream Workflow Automation (Optional)
PIPEDREAM_PROJECT_ID=your-project-id
PIPEDREAM_CLIENT_ID=your-client-id
PIPEDREAM_CLIENT_SECRET=your-client-secret
PIPEDREAM_ENVIRONMENT=production

# AI Tools
EXA_API_KEY=your-exa-key
FAL_KEY=your-fal-key

# OpenAI (Required for LangChain orchestration)
OPENAI_API_KEY=your-openai-key
ANTHROPIC_API_KEY=your-anthropic-key  # Optional, for Claude agents

# Required for agent tools
TAVILY_API_KEY=your-tavily-key  # Web search
```

### 3. Database Setup

1. Go to Supabase Dashboard → SQL Editor
2. Run `database/schema.sql`
3. Run `database/rag_functions.sql`
4. Run `supabase/migrations/001_create_workflow_tables.sql`
5. Run `supabase/migrations/002_create_agent_orchestration_tables.sql`

### 4. Storage Setup

Create storage bucket:
- Name: `knowledge-files`
- Public: No
- Max file size: 50 MB

### 5. Enable Realtime

In Supabase Dashboard → Database → Replication:
- Enable for: `chats`, `messages`, `agent_executions`, `workflow_executions`

### 6. Run Development Server

```bash
pnpm dev
```

Visit `http://localhost:3000`

## 📚 Documentation

**📖 [View All Documentation →](./docs/)**

Key guides:
- **[Agent Setup Guide](./docs/AGENT_SETUP_GUIDE.md)** - Quick start for AI agents
- **[React Query Guide](./docs/REACT_QUERY_GUIDE.md)** - Caching & performance
- **[Pipedream Integration](./docs/PIPEDREAM_COMPLETE.md)** - Workflow automation
- **[Supabase Setup](./docs/SUPABASE_SETUP.md)** - Database configuration
- **[Implementation Summary](./docs/IMPLEMENTATION_SUMMARY.md)** - What's been built

See the [docs/](./docs/) folder for complete documentation.

## 🎯 Key Endpoints

- `/dashboard` - Main dashboard
- `/dashboard/agents` - Agents management
- `/dashboard/agents/[id]/execute` - Agent execution with streaming
- `/dashboard/workflows` - Pipedream workflows (2,800+ apps)
- `/dashboard/integrations` - Connect apps
- `/dashboard/prompts` - Prompt library
- `/signin` - Sign in page
- `/signup` - Sign up page

## 🔑 API Routes

### Agent APIs
- `POST /api/agents` - Create agent
- `POST /api/agents/[id]/execute` - Execute agent (non-streaming)
- `POST /api/agents/[id]/stream` - Execute agent with SSE streaming
- `GET /api/agents/[id]` - Get agent details
- `PUT /api/agents/[id]` - Update agent
- `DELETE /api/agents/[id]` - Delete agent

### Workflow APIs
- `POST /api/workflows/trigger` - Trigger workflow
- `GET /api/pipedream/apps` - List all Pipedream apps
- `GET /api/pipedream/apps/[slug]/actions` - Get app actions
- `GET /api/pipedream/workflows` - List workflows
- `POST /api/pipedream/workflows` - Create workflow

### Other APIs
- `POST /api/knowledge/upload` - Upload file
- `POST /api/chat` - Chat with AI

## 📦 Project Structure

```
agent_flow/
├── app/              # Next.js app router
│   ├── api/          # API routes
│   ├── dashboard/    # Dashboard pages
│   └── auth/         # Auth pages
├── components/       # React components
├── lib/              # Utilities & clients
│   ├── supabase/     # Supabase clients
│   ├── portkey/      # Portkey integration
│   ├── agents/       # Agent execution
│   ├── rag/          # RAG utilities
│   └── realtime/     # Real-time subscriptions
├── database/         # SQL schemas
└── public/           # Static assets
```

## 🧪 Testing

1. Sign up with email
2. Create a chat and verify persistence
3. Create an agent
4. Upload a knowledge file
5. Test real-time updates

## 🚢 Deployment

### Vercel

1. Push to GitHub
2. Import to Vercel
3. Add environment variables
4. Deploy

### Supabase Configuration

- Set redirect URLs in Supabase Dashboard
- Configure OAuth providers
- Set up storage policies

## 📝 License

Private - All rights reserved

## 🤝 Support

See documentation files for detailed implementation guides.

