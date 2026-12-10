# Supabase Workflow Setup Guide

This guide will help you set up the Supabase database schema for workflows, content management, and Pipedream integration with real-time capabilities.

## Prerequisites

- Supabase project (project-ref: `ddbqdpaujzegakvvjmcc`)
- Supabase access token: YOUR_SUPABASE_ACCESS_TOKEN
- Pipedream account with credentials in `.env.local`

## Setup Steps

### 1. Apply Database Migration

You can apply the migration using the Supabase MCP server or directly through the Supabase dashboard.

#### Option A: Using MCP (Recommended)

The MCP server is already configured in `mcp-config.json`. Use the `apply_migration` tool:

```typescript
// The migration creates:
// - workflows table
// - workflow_executions table
// - content table
// - pipedream_integrations table
// - workflow_steps table
// - All necessary indexes and RLS policies
// - Real-time subscriptions
```

#### Option B: Using Supabase SQL Editor

1. Go to https://supabase.com/dashboard/project/ddbqdpaujzegakvvjmcc/editor
2. Copy the contents of `supabase/migrations/001_create_workflow_tables.sql`
3. Paste and run in the SQL editor

### 2. Generate TypeScript Types

After applying the migration, generate TypeScript types:

```bash
npx supabase gen types typescript --project-id ddbqdpaujzegakvvjmcc > lib/supabase/database.types.ts
```

Or use the MCP tool:
```typescript
// Use the generate_typescript_types MCP tool
```

### 3. Configure Real-time

Real-time is enabled by default for all tables. The migration includes:

```sql
alter publication supabase_realtime add table public.workflows;
alter publication supabase_realtime add table public.workflow_executions;
alter publication supabase_realtime add table public.content;
alter publication supabase_realtime add table public.pipedream_integrations;
alter publication supabase_realtime add table public.workflow_steps;
```

### 4. Verify Environment Variables

Ensure these are set in `.env.local`:

```bash
# Supabase (Required)
NEXT_PUBLIC_SUPABASE_URL=https://ddbqdpaujzegakvvjmcc.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Pipedream (Required)
PIPEDREAM_PROJECT_ID=proj_rKs32DK
PIPEDREAM_CLIENT_ID=yIXGfrbiYejFYW0do5Vde612_u3l8lNJYZ_mTiSBMkY
PIPEDREAM_CLIENT_SECRET=FdZqzJsihGMlgPGK6TWzLaG2CfkbAOnAt5WyYDYU1CE
PIPEDREAM_ENVIRONMENT=production
```

## Usage Examples

### Creating a Workflow

```typescript
import { workflowOperations } from '@/lib/supabase/workflows'

const workflow = await workflowOperations.create({
  name: "Email Notification Workflow",
  description: "Send email when new user signs up",
  status: "active",
  trigger_type: "event",
  config: {
    trigger: "user.signup",
    actions: ["send_email", "log_event"]
  },
  user_id: userId,
  pipedream_workflow_id: "wf_abc123",
  metadata: {
    version: "1.0",
    tags: ["email", "notification"]
  }
})
```

### Real-time Subscription

```typescript
import { workflowOperations } from '@/lib/supabase/workflows'

// Subscribe to workflow changes
const subscription = workflowOperations.subscribeToChanges(userId, (workflow) => {
  console.log('Workflow updated:', workflow)
  // Update UI, trigger notifications, etc.
})

// Clean up when component unmounts
subscription.unsubscribe()
```

### Tracking Workflow Execution

```typescript
import { executionOperations } from '@/lib/supabase/workflows'

// Start execution
const execution = await executionOperations.create({
  workflow_id: workflowId,
  status: "running",
  input_data: { userId: "123", event: "signup" }
})

// Subscribe to execution updates
const sub = executionOperations.subscribeToWorkflowExecutions(workflowId, (exec) => {
  if (exec.status === 'completed') {
    console.log('Workflow completed:', exec.output_data)
  } else if (exec.status === 'failed') {
    console.error('Workflow failed:', exec.error_message)
  }
})

// Update status when complete
await executionOperations.updateStatus(execution.id, 'completed')
```

### Managing Content

```typescript
import { contentOperations } from '@/lib/supabase/workflows'

// Create content
const content = await contentOperations.create({
  title: "Workflow Template",
  content_type: "template",
  body: "This is a reusable workflow template",
  rich_content: {
    steps: [...],
    variables: {...}
  },
  workflow_id: workflowId,
  tags: ["template", "automation"],
  user_id: userId
})

// Get all templates
const templates = await contentOperations.getAll(userId, {
  contentType: "template",
  tags: ["automation"]
})
```

### Pipedream Integration

```typescript
import { pipedreamOperations } from '@/lib/supabase/workflows'

// Link Pipedream workflow
const integration = await pipedreamOperations.create({
  workflow_id: workflowId,
  pipedream_workflow_id: "p_abc123",
  webhook_url: "https://pipedream.com/webhooks/...",
  api_endpoint: "https://api.pipedream.com/v1/workflows/...",
  config: {
    environment: "production",
    triggers: ["http"],
    actions: ["email", "slack"]
  }
})

// Update sync status
await pipedreamOperations.updateLastSync(integration.id)
```

## Database Schema

### Tables

1. **workflows** - Main workflow definitions
   - Stores workflow configuration, status, and metadata
   - Links to Pipedream workflows via `pipedream_workflow_id`

2. **workflow_executions** - Execution history and logs
   - Tracks each workflow run with input/output data
   - Real-time status updates (running → completed/failed)

3. **content** - Reusable templates and documents
   - Versioned content with rich JSON data
   - Tagging and categorization support

4. **pipedream_integrations** - Pipedream connection details
   - Webhook URLs and API endpoints
   - Sync status and configuration

5. **workflow_steps** - Individual workflow steps
   - Ordered sequence of actions
   - Step configuration and parameters

### Security

- Row Level Security (RLS) enabled on all tables
- Users can only access their own data
- Policies automatically filter by `user_id`

### Performance

- Indexes on all foreign keys
- GIN index on content tags for fast filtering
- Optimized queries with proper joins

## API Routes to Create

Create these API routes in your Next.js app:

### `/app/api/workflows/route.ts`
```typescript
import { workflowOperations } from '@/lib/supabase/workflows'

export async function GET(request: Request) {
  // Get user ID from auth
  const workflows = await workflowOperations.getAll(userId)
  return Response.json(workflows)
}

export async function POST(request: Request) {
  const body = await request.json()
  const workflow = await workflowOperations.create(body)
  return Response.json(workflow)
}
```

### `/app/api/workflows/[id]/execute/route.ts`
```typescript
import { executionOperations } from '@/lib/supabase/workflows'

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { inputData } = await request.json()
  
  // Create execution record
  const execution = await executionOperations.create({
    workflow_id: params.id,
    status: "running",
    input_data: inputData
  })
  
  // Trigger Pipedream workflow
  // ... Pipedream API call ...
  
  return Response.json(execution)
}
```

## Troubleshooting

### Real-time not working
1. Check that real-time is enabled in Supabase dashboard
2. Verify the tables are added to `supabase_realtime` publication
3. Ensure RLS policies allow the user to read the data

### Migration fails
1. Check for existing tables with same names
2. Verify `uuid-ossp` extension is available
3. Run each section of the migration separately to identify issues

### Type errors
1. Regenerate TypeScript types after schema changes
2. Clear `.next` cache and restart dev server
3. Ensure `@supabase/supabase-js` is up to date

## Next Steps

1. Apply the migration using MCP or SQL editor
2. Generate TypeScript types
3. Create API routes for workflow CRUD operations
4. Build UI components for workflow management
5. Integrate with Pipedream API for execution
6. Set up real-time listeners in your React components

## Resources

- [Supabase Realtime Docs](https://supabase.com/docs/guides/realtime)
- [Supabase RLS Guide](https://supabase.com/docs/guides/auth/row-level-security)
- [Pipedream API Docs](https://pipedream.com/docs/api/)
- [MCP Supabase Server](https://github.com/supabase/mcp-server-supabase)
