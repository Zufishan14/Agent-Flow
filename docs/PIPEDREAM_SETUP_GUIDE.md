# Pipedream Complete Setup Guide

## 🎯 Overview

This guide will help you set up Pipedream triggers, deployments, and webhook recording for all workflow executions in your database.

## 📋 Prerequisites

- Pipedream account ([sign up here](https://pipedream.com))
- Supabase project with migrations applied
- Environment variables configured

## 🗄️ Database Tables

The following tables are already created via the migration:

### 1. `workflows`
Stores workflow definitions
- `id` - UUID primary key
- `name` - Workflow name
- `description` - Workflow description
- `status` - draft, active, paused, archived
- `trigger_type` - manual, scheduled, webhook, event
- `pipedream_workflow_id` - Pipedream workflow ID
- `config` - JSON configuration
- `user_id` - User who created it

### 2. `workflow_executions`
Records every workflow execution
- `id` - UUID primary key
- `workflow_id` - Reference to workflow
- `status` - running, completed, failed, cancelled
- `started_at` - Execution start time
- `completed_at` - Execution completion time
- `error_message` - Error if failed
- `input_data` - Input JSON
- `output_data` - Output JSON
- `execution_logs` - Array of log entries
- `pipedream_execution_id` - Pipedream execution ID

### 3. `pipedream_integrations`
Links workflows to Pipedream
- `id` - UUID primary key
- `workflow_id` - Reference to workflow
- `pipedream_workflow_id` - Pipedream workflow ID
- `webhook_url` - Webhook endpoint
- `api_endpoint` - API endpoint
- `is_active` - Active status
- `last_sync_at` - Last sync timestamp

### 4. `workflow_steps`
Stores workflow step definitions
- `id` - UUID primary key
- `workflow_id` - Reference to workflow
- `step_order` - Order in workflow
- `step_type` - action, condition, loop, trigger
- `step_name` - Step name
- `config` - Step configuration JSON

### 5. `content`
Stores workflow-related content
- `id` - UUID primary key
- `title` - Content title
- `content_type` - document, template, prompt, code, data
- `workflow_id` - Optional workflow reference
- `tags` - Array of tags
- `user_id` - Owner

## 🔧 API Endpoints

### 1. Deploy Workflow
`POST /api/pipedream/deploy`

**Purpose**: Deploy a workflow to Pipedream and save to database

**Request Body**:
```json
{
  "workflow_id": "optional-existing-workflow-uuid",
  "name": "My Workflow",
  "description": "Workflow description",
  "trigger_type": "webhook",
  "steps": [
    {
      "name": "trigger",
      "type": "webhook"
    },
    {
      "name": "send_slack_message",
      "app": "slack",
      "action": "send_message",
      "params": {
        "channel": "#general",
        "text": "Hello from workflow"
      }
    }
  ]
}
```

**Response**:
```json
{
  "success": true,
  "workflow": {
    "id": "uuid",
    "name": "My Workflow",
    "pipedream_workflow_id": "p_123abc",
    "status": "active"
  },
  "pipedream_workflow": {
    "id": "p_123abc",
    "name": "My Workflow",
    "active": true
  },
  "webhook_url": "https://yourapp.com/api/pipedream/webhook"
}
```

### 2. Trigger Workflow
`POST /api/pipedream/trigger`

**Purpose**: Manually trigger a workflow execution

**Request Body**:
```json
{
  "workflow_id": "workflow-uuid",
  "input_data": {
    "message": "Hello",
    "user": "john@example.com"
  }
}
```

**Response**:
```json
{
  "success": true,
  "execution_id": "execution-uuid",
  "result": {
    "status": "completed",
    "output": {}
  }
}
```

### 3. Webhook Receiver
`POST /api/pipedream/webhook`

**Purpose**: Receive execution callbacks from Pipedream

**Request Body** (sent by Pipedream):
```json
{
  "workflow_id": "p_123abc",
  "execution_id": "pd_exec_xyz",
  "status": "completed",
  "started_at": "2025-01-03T10:00:00Z",
  "completed_at": "2025-01-03T10:00:05Z",
  "input": {},
  "output": {},
  "logs": [],
  "metadata": {}
}
```

### 4. Get Executions
`GET /api/workflows/executions`

**Purpose**: Fetch workflow execution history

**Query Parameters**:
- `workflow_id` - Filter by workflow (optional)
- `status` - Filter by status (optional)
- `limit` - Number of results (default: 50)
- `offset` - Pagination offset (default: 0)

**Response**:
```json
{
  "executions": [
    {
      "id": "uuid",
      "workflow_id": "workflow-uuid",
      "status": "completed",
      "started_at": "2025-01-03T10:00:00Z",
      "completed_at": "2025-01-03T10:00:05Z",
      "input_data": {},
      "output_data": {},
      "workflows": {
        "id": "uuid",
        "name": "My Workflow"
      }
    }
  ],
  "total": 100,
  "limit": 50,
  "offset": 0
}
```

## 🚀 Setup Steps

### Step 1: Apply Database Migrations

The migration is already in `supabase/migrations/001_create_workflow_tables.sql`

To apply it:

```bash
# If using Supabase CLI
supabase migration up

# Or apply manually in Supabase Dashboard → SQL Editor
```

### Step 2: Configure Pipedream

1. Go to [Pipedream Dashboard](https://pipedream.com)
2. Navigate to **Settings** → **OAuth Apps**
3. Click **Create OAuth App**
4. Fill in details:
   - **Name**: AgentFlow
   - **Redirect URI**: `http://localhost:3000/api/pipedream/callback` (dev) or `https://yourdomain.com/api/pipedream/callback` (prod)
5. Copy credentials to `.env.local`:

```bash
PIPEDREAM_PROJECT_ID=proj_xxxxxxxxxx
PIPEDREAM_CLIENT_ID=your_client_id
PIPEDREAM_CLIENT_SECRET=your_client_secret
PIPEDREAM_ENVIRONMENT=production
```

### Step 3: Set Up Webhook in Pipedream

For each workflow in Pipedream:

1. Add a **Webhook Trigger** as the first step
2. Configure it to send results to: `https://yourdomain.com/api/pipedream/webhook`
3. In the last step, add an **HTTP Request** action:
   - **Method**: POST
   - **URL**: `https://yourdomain.com/api/pipedream/webhook`
   - **Body**:
   ```json
   {
     "workflow_id": "{{steps.trigger.context.workflow_id}}",
     "execution_id": "{{steps.trigger.context.execution_id}}",
     "status": "completed",
     "started_at": "{{steps.trigger.context.ts}}",
     "completed_at": "{{Date.now()}}",
     "input": {{steps.trigger.event}},
     "output": {{steps.your_last_step.$return_value}},
     "logs": []
   }
   ```

### Step 4: Deploy Your First Workflow

**Example: Slack Notification Workflow**

```typescript
// In your app
const response = await fetch('/api/pipedream/deploy', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Slack Notification',
    description: 'Send a message to Slack when triggered',
    trigger_type: 'webhook',
    steps: [
      {
        name: 'trigger',
        type: 'webhook',
        config: {}
      },
      {
        name: 'send_message',
        app: 'slack',
        action: 'send_message',
        config: {
          channel: '#notifications',
          text: 'New event received!'
        }
      }
    ]
  })
})

const { workflow, webhook_url } = await response.json()
console.log('Workflow deployed!', workflow)
console.log('Webhook URL:', webhook_url)
```

### Step 5: Trigger the Workflow

```typescript
const response = await fetch('/api/pipedream/trigger', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    workflow_id: 'your-workflow-uuid',
    input_data: {
      message: 'Hello from AgentFlow!',
      user: 'john@example.com'
    }
  })
})

const { execution_id } = await response.json()
console.log('Workflow triggered!', execution_id)
```

### Step 6: View Execution History

```typescript
const response = await fetch('/api/workflows/executions?limit=10')
const { executions } = await response.json()

executions.forEach(exec => {
  console.log(`${exec.workflows.name}: ${exec.status}`)
  console.log(`Duration: ${exec.completed_at - exec.started_at}ms`)
})
```

## 📊 Monitoring & Debugging

### View Executions in Supabase

```sql
-- All executions
SELECT 
  we.id,
  w.name as workflow_name,
  we.status,
  we.started_at,
  we.completed_at,
  we.error_message
FROM workflow_executions we
JOIN workflows w ON we.workflow_id = w.id
ORDER BY we.started_at DESC
LIMIT 50;

-- Failed executions
SELECT * FROM workflow_executions
WHERE status = 'failed'
ORDER BY started_at DESC;

-- Execution stats by workflow
SELECT 
  w.name,
  COUNT(*) as total_executions,
  SUM(CASE WHEN we.status = 'completed' THEN 1 ELSE 0 END) as successful,
  SUM(CASE WHEN we.status = 'failed' THEN 1 ELSE 0 END) as failed,
  AVG(EXTRACT(EPOCH FROM (we.completed_at - we.started_at))) as avg_duration_seconds
FROM workflow_executions we
JOIN workflows w ON we.workflow_id = w.id
GROUP BY w.name;
```

### Enable Realtime Updates

```typescript
// In your React component
import { createClient } from '@/lib/supabase/client'

const supabase = createClient()

// Subscribe to new executions
const subscription = supabase
  .channel('workflow_executions')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'workflow_executions'
  }, (payload) => {
    console.log('New execution:', payload.new)
  })
  .subscribe()

// Subscribe to execution updates
supabase
  .channel('workflow_updates')
  .on('postgres_changes', {
    event: 'UPDATE',
    schema: 'public',
    table: 'workflow_executions'
  }, (payload) => {
    console.log('Execution updated:', payload.new)
  })
  .subscribe()
```

## 🔐 Security Best Practices

1. **Webhook Signature Verification**
   - Add `X-Pipedream-Signature` header validation
   - Use shared secret for HMAC verification

2. **Rate Limiting**
   - Implement rate limiting on webhook endpoint
   - Prevent abuse and DDoS attacks

3. **Authentication**
   - All API routes require authentication
   - Row-level security enabled on all tables

4. **HTTPS Only**
   - Use HTTPS in production
   - Validate SSL certificates

## 🐛 Troubleshooting

### Executions Not Recording

**Check:**
1. Webhook URL is correct in Pipedream
2. Pipedream workflow has HTTP request step at the end
3. Database tables exist and have correct permissions
4. Check Supabase logs for errors

**Solution:**
```sql
-- Check if tables exist
SELECT tablename FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename LIKE 'workflow%';

-- Check RLS policies
SELECT * FROM pg_policies 
WHERE tablename IN ('workflows', 'workflow_executions');
```

### Webhook Returns 404

**Check:**
1. Workflow exists in database
2. `pipedream_workflow_id` is set correctly
3. API route is deployed

**Solution:**
```typescript
// Verify workflow exists
const response = await fetch(`/api/pipedream/workflows/${workflowId}`)
const workflow = await response.json()
console.log(workflow)
```

### Executions Stuck in "Running"

**Check:**
1. Pipedream workflow completed successfully
2. Webhook callback was sent
3. Network connectivity

**Solution:**
```sql
-- Manually update stuck executions
UPDATE workflow_executions
SET status = 'failed',
    completed_at = NOW(),
    error_message = 'Execution timeout'
WHERE status = 'running'
AND started_at < NOW() - INTERVAL '1 hour';
```

## 📈 Performance Optimization

1. **Indexes** - Already created on frequently queried columns
2. **Pagination** - Use limit/offset for large result sets
3. **Caching** - Cache workflow definitions in memory
4. **Batch Processing** - Process webhooks in batches if high volume

## 🎉 Example Workflows

### 1. Email Notification on Form Submit

```json
{
  "name": "Email on Form Submit",
  "trigger_type": "webhook",
  "steps": [
    {
      "name": "trigger",
      "type": "webhook"
    },
    {
      "name": "send_email",
      "app": "gmail",
      "action": "send_email",
      "config": {
        "to": "admin@example.com",
        "subject": "New Form Submission",
        "body": "{{steps.trigger.event.data}}"
      }
    }
  ]
}
```

### 2. Create Jira Ticket

```json
{
  "name": "Create Jira Ticket",
  "trigger_type": "manual",
  "steps": [
    {
      "name": "create_issue",
      "app": "jira",
      "action": "create_issue",
      "config": {
        "project": "PROJ",
        "issue_type": "Bug",
        "summary": "{{trigger.summary}}",
        "description": "{{trigger.description}}"
      }
    }
  ]
}
```

### 3. Sync to Google Sheets

```json
{
  "name": "Log to Google Sheets",
  "trigger_type": "webhook",
  "steps": [
    {
      "name": "trigger",
      "type": "webhook"
    },
    {
      "name": "append_row",
      "app": "google_sheets",
      "action": "append_row",
      "config": {
        "spreadsheet_id": "your-sheet-id",
        "values": ["{{steps.trigger.event.timestamp}}", "{{steps.trigger.event.data}}"]
      }
    }
  ]
}
```

## 📚 Additional Resources

- [Pipedream Docs](https://pipedream.com/docs)
- [Supabase Realtime](https://supabase.com/docs/guides/realtime)
- [Webhook Best Practices](https://pipedream.com/docs/workflows/steps/triggers/#http-requests)

---

**Setup Complete! 🎉** Your Pipedream integration is now fully configured with triggers, deployments, and execution recording.
