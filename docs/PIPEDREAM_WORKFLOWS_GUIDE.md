# Pipedream Workflows Integration Guide

**For AgentFlow Platform**  
**Date:** November 2, 2025  
**Purpose:** Complete guide to integrating Pipedream workflows for automation

---

## Table of Contents
1. [What are Pipedream Workflows?](#what-are-pipedream-workflows)
2. [Architecture & Concepts](#architecture--concepts)
3. [Integration Methods](#integration-methods)
4. [Implementation for AgentFlow](#implementation-for-agentflow)
5. [Common Workflow Examples](#common-workflow-examples)
6. [Code Examples](#code-examples)
7. [Migration from Composio](#migration-from-composio)

---

## What are Pipedream Workflows?

Pipedream workflows are **serverless automation sequences** that connect APIs, databases, and AI models without managing infrastructure.

### Key Features
- **2,800+ Pre-built Integrations**: Slack, Gmail, Notion, Jira, GitHub, Salesforce, etc.
- **10,000+ Built-in Actions**: Ready-to-use API operations
- **Multiple Triggers**: HTTP, Webhooks, Schedule, Email, SDK
- **Code Steps**: Write custom Node.js, Python, Go, or Bash
- **Real-time Execution**: Instant workflow execution
- **Built-in Auth**: OAuth handled automatically

### Workflow Structure
```
[TRIGGER] → [STEP 1] → [STEP 2] → [STEP 3] → [ACTION]
    ↓           ↓          ↓          ↓          ↓
  Event      Process    Transform   Validate   Output
```

**Example Flow:**
```
New Email (Gmail) → Extract Data → Check Conditions → Send to Slack → Create Jira Ticket
```

---

## Architecture & Concepts

### 1. Triggers (How Workflows Start)

**Available Trigger Types:**

#### HTTP/Webhook Trigger
```javascript
// Automatically get a unique URL when you create the trigger
// Example: https://eowx123456.m.pipedream.net
// Any POST/GET request to this URL triggers the workflow
```

**Use Case:** Trigger from your Next.js app
```typescript
// From AgentFlow
await fetch('https://eowx123456.m.pipedream.net', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    userId: user.id,
    action: 'send_message',
    data: { channel: '#general', message: 'Hello!' }
  })
})
```

#### Scheduled Trigger
```javascript
// Cron syntax: Run every day at 9 AM
0 9 * * *

// Or use simple schedule: Every hour, Every day, etc.
```

**Use Case:** Daily reports, backup tasks, cleanup jobs

#### App-Specific Triggers
- **Gmail**: New email, New labeled email, New attachment
- **Slack**: New message, New reaction, User joined channel
- **Notion**: New database item, Page updated, Database updated
- **Jira**: New issue, Issue updated, Comment added
- **Google Calendar**: New event, Event updated, Event starting soon

### 2. Steps (Processing Logic)

Each workflow can have multiple steps that process data:

#### Action Steps
```javascript
// Pre-built actions from 2,800+ apps
slack.send_message({
  channel: "#general",
  text: "Workflow triggered!"
})
```

#### Code Steps
```javascript
// Custom Node.js code
export default defineComponent({
  async run({ steps, $ }) {
    // Access data from previous steps
    const emailData = steps.trigger.event.body
    
    // Custom processing
    const summary = emailData.content.substring(0, 100)
    
    // Return data for next steps
    return {
      summary,
      timestamp: new Date().toISOString()
    }
  }
})
```

#### Data Transformer Steps
```javascript
// Built-in transformers
- Filter: Only continue if condition is met
- Delay: Wait before next step
- Split: Process array items individually
- Merge: Combine data from multiple steps
```

### 3. Actions (Final Output)

Actions send data to external services:
- Send Slack message
- Create Jira ticket
- Add to Google Sheets
- Send email via Gmail
- Update Notion database
- Create GitHub issue
- Post to social media

---

## Integration Methods

Pipedream offers **3 ways** to integrate with your Next.js app:

### Method 1: Pipedream Connect SDK (Recommended for AgentFlow)

**Best for:** Embedding workflows directly in your app UI

```bash
pnpm add @pipedream/sdk
```

#### Features:
- ✅ Embed 10,000+ actions in your app
- ✅ Managed OAuth (users connect their accounts in your UI)
- ✅ Frontend + Backend SDKs
- ✅ Pre-built React components
- ✅ User account management

#### Example Architecture:
```
AgentFlow UI → Pipedream Connect → User's Connected Accounts → APIs
     ↓
  Show available integrations (Slack, Gmail, etc.)
     ↓
  User clicks "Connect Slack"
     ↓
  Pipedream handles OAuth popup
     ↓
  Store connection in Supabase
     ↓
  Execute actions via SDK
```

### Method 2: REST API (For Backend Control)

**Best for:** Server-side workflow management

```typescript
// Create workflow programmatically
const response = await fetch('https://api.pipedream.com/v1/workflows', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${PIPEDREAM_API_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'Send Slack Notification',
    trigger: {
      type: 'http',
    },
    steps: [
      {
        type: 'action',
        app: 'slack',
        action: 'send_message',
        params: {
          channel: '#notifications',
          text: '{{trigger.event.body.message}}'
        }
      }
    ]
  })
})
```

### Method 3: HTTP Triggers (Simplest)

**Best for:** Quick integration without SDK

```typescript
// Just call the webhook URL
async function triggerWorkflow(data: any) {
  await fetch('https://eowx123456.m.pipedream.net', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
}

// Use in your app
await triggerWorkflow({
  type: 'new_chat_message',
  userId: user.id,
  message: 'Hello from AgentFlow!'
})
```

---

## Implementation for AgentFlow

### Recommended Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AgentFlow Frontend                        │
│  ┌────────────────────┐    ┌──────────────────────────┐   │
│  │  Integrations Page │───→│ Pipedream Connect Widget │   │
│  │  (User clicks      │    │ (OAuth popup)            │   │
│  │   "Connect Slack") │    └──────────────────────────┘   │
│  └────────────────────┘                                     │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                  AgentFlow Backend (Next.js API)             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ POST /api/integrations/connect                       │  │
│  │  - Create Pipedream account for user                 │  │
│  │  - Store external_id in Supabase                     │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ POST /api/workflows/execute                          │  │
│  │  - Get user's connected accounts                     │  │
│  │  - Execute workflow action via SDK                   │  │
│  │  - Log execution in Supabase                         │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│                      Pipedream Platform                      │
│  - Manages OAuth tokens securely                            │
│  - Executes workflows                                        │
│  - Handles API rate limits                                  │
│  - Provides execution logs                                  │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│              External APIs (Slack, Gmail, etc.)              │
└─────────────────────────────────────────────────────────────┘
```

### Step-by-Step Implementation

#### Phase 1: Setup Pipedream Project

1. **Create Account**: https://pipedream.com/sign-up
2. **Get API Keys**:
   - Go to Settings → API Keys
   - Create new key for production
   - Note: Publishable key (public) + Secret key (private)

3. **Install SDK**:
```bash
pnpm add @pipedream/sdk
```

#### Phase 2: Backend Integration

**File: `lib/pipedream/client.ts`**
```typescript
import { createFrontendClient, createBackendClient } from '@pipedream/sdk'

// Backend client (server-side only)
export const pipedreamBackend = createBackendClient({
  apiKey: process.env.PIPEDREAM_API_KEY!,
  projectId: process.env.PIPEDREAM_PROJECT_ID!,
})

// Frontend client factory
export function createPipedreamFrontend() {
  return createFrontendClient({
    publishableKey: process.env.NEXT_PUBLIC_PIPEDREAM_PUBLISHABLE_KEY!,
    projectId: process.env.NEXT_PUBLIC_PIPEDREAM_PROJECT_ID!,
  })
}

// Helper: Create user in Pipedream
export async function createPipedreamUser(userId: string, email: string) {
  const response = await pipedreamBackend.accounts.create({
    external_id: userId, // Your AgentFlow user ID
    email,
  })
  return response.id // Pipedream account ID
}

// Helper: Get user's connected apps
export async function getUserConnections(userId: string) {
  const accounts = await pipedreamBackend.accounts.list({
    external_id: userId,
  })
  return accounts.data
}

// Helper: Execute an action
export async function executeAction(
  accountId: string,
  actionId: string,
  params: Record<string, any>
) {
  const result = await pipedreamBackend.actions.invoke({
    account_id: accountId,
    action: actionId,
    params,
  })
  return result
}
```

**File: `app/api/integrations/pipedream/connect/route.ts`**
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { createPipedreamUser } from '@/lib/pipedream/client'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = createClient()
  
  // Get authenticated user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  try {
    // Create Pipedream account for this user
    const pipedreamAccountId = await createPipedreamUser(
      user.id,
      user.email!
    )
    
    // Store in Supabase
    await supabase.from('user_profiles').update({
      pipedream_account_id: pipedreamAccountId,
    }).eq('id', user.id)
    
    return NextResponse.json({ 
      success: true,
      accountId: pipedreamAccountId,
    })
  } catch (error) {
    console.error('Error creating Pipedream user:', error)
    return NextResponse.json(
      { error: 'Failed to initialize integrations' },
      { status: 500 }
    )
  }
}
```

**File: `app/api/workflows/execute/route.ts`**
```typescript
import { NextRequest, NextResponse } from 'next/server'
import { executeAction, getUserConnections } from '@/lib/pipedream/client'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  const { actionId, appId, params } = await request.json()
  
  try {
    // Get user's connected accounts
    const connections = await getUserConnections(user.id)
    
    // Find the right account for this app
    const account = connections.find(c => c.app === appId)
    if (!account) {
      return NextResponse.json(
        { error: `${appId} not connected` },
        { status: 400 }
      )
    }
    
    // Execute the action
    const result = await executeAction(account.id, actionId, params)
    
    // Log execution in Supabase
    await supabase.from('workflow_executions').insert({
      user_id: user.id,
      app_id: appId,
      action_id: actionId,
      status: 'success',
      result: result,
    })
    
    return NextResponse.json({ success: true, result })
  } catch (error) {
    console.error('Workflow execution error:', error)
    return NextResponse.json(
      { error: 'Workflow execution failed' },
      { status: 500 }
    )
  }
}
```

#### Phase 3: Frontend Integration

**File: `components/dashboard/pipedream-connect-button.tsx`**
```typescript
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { createPipedreamFrontend } from '@/lib/pipedream/client'

interface PipedreamConnectButtonProps {
  appId: string // 'slack', 'gmail', etc.
  appName: string
  onConnected?: () => void
}

export function PipedreamConnectButton({ 
  appId, 
  appName, 
  onConnected 
}: PipedreamConnectButtonProps) {
  const [isConnecting, setIsConnecting] = useState(false)
  
  const handleConnect = async () => {
    setIsConnecting(true)
    
    try {
      // Initialize frontend client
      const pipedream = createPipedreamFrontend()
      
      // Open OAuth popup
      const { account } = await pipedream.connectAccount({
        app: appId,
      })
      
      console.log('Connected account:', account)
      
      // Store in backend
      await fetch('/api/integrations/pipedream/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appId,
          accountId: account.id,
        })
      })
      
      onConnected?.()
    } catch (error) {
      console.error('Connection error:', error)
    } finally {
      setIsConnecting(false)
    }
  }
  
  return (
    <Button 
      onClick={handleConnect} 
      disabled={isConnecting}
    >
      {isConnecting ? 'Connecting...' : `Connect ${appName}`}
    </Button>
  )
}
```

**File: `components/dashboard/workflow-action-button.tsx`**
```typescript
'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface WorkflowActionProps {
  appId: string
  actionId: string
  label: string
  params: Record<string, any>
  onSuccess?: (result: any) => void
}

export function WorkflowActionButton({
  appId,
  actionId,
  label,
  params,
  onSuccess,
}: WorkflowActionProps) {
  const [isExecuting, setIsExecuting] = useState(false)
  
  const handleExecute = async () => {
    setIsExecuting(true)
    
    try {
      const response = await fetch('/api/workflows/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId, actionId, params })
      })
      
      const data = await response.json()
      
      if (data.success) {
        onSuccess?.(data.result)
      }
    } catch (error) {
      console.error('Execution error:', error)
    } finally {
      setIsExecuting(false)
    }
  }
  
  return (
    <Button onClick={handleExecute} disabled={isExecuting}>
      {isExecuting ? 'Executing...' : label}
    </Button>
  )
}
```

#### Phase 4: Supabase Schema

```sql
-- Add to user_profiles table
ALTER TABLE user_profiles ADD COLUMN pipedream_account_id TEXT;

-- Workflow executions log
CREATE TABLE workflow_executions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id),
  workspace_id UUID REFERENCES workspaces(id),
  
  -- Workflow info
  app_id TEXT NOT NULL,
  action_id TEXT NOT NULL,
  
  -- Execution details
  status TEXT CHECK (status IN ('success', 'failed', 'pending')),
  params JSONB,
  result JSONB,
  error_message TEXT,
  
  -- Metadata
  executed_at TIMESTAMP DEFAULT NOW(),
  duration_ms INT
);

CREATE INDEX idx_executions_user ON workflow_executions(user_id, executed_at DESC);
CREATE INDEX idx_executions_app ON workflow_executions(app_id, executed_at DESC);
```

---

## Common Workflow Examples

### Example 1: Send Slack Message When Chat Created

**Trigger:** HTTP webhook from AgentFlow  
**Action:** Send Slack message

```typescript
// In your chat creation code
async function createChat(userId: string, title: string) {
  // ... create chat in Supabase
  
  // Trigger Pipedream workflow
  await fetch('https://eowx123456.m.pipedream.net', {
    method: 'POST',
    body: JSON.stringify({
      event: 'chat_created',
      userId,
      title,
      timestamp: new Date().toISOString(),
    })
  })
}
```

**Pipedream Workflow:**
```javascript
// Step 1: HTTP Trigger (receives data from AgentFlow)
// Automatic - no code needed

// Step 2: Send to Slack
export default defineComponent({
  props: {
    slack: {
      type: "app",
      app: "slack",
    }
  },
  async run({ steps, $ }) {
    await $.send.http({
      url: 'https://slack.com/api/chat.postMessage',
      headers: {
        'Authorization': `Bearer ${this.slack.$auth.oauth_access_token}`
      },
      data: {
        channel: '#notifications',
        text: `New chat created: ${steps.trigger.event.body.title}`
      }
    })
  }
})
```

### Example 2: Daily Summary Report

**Trigger:** Scheduled (daily at 9 AM)  
**Action:** Compile data → Send email

```javascript
// Pipedream Workflow

// Step 1: Scheduled Trigger
// Cron: 0 9 * * *

// Step 2: Fetch data from AgentFlow API
export default defineComponent({
  async run({ steps, $ }) {
    const response = await fetch('https://agentflow.com/api/analytics/daily', {
      headers: {
        'Authorization': `Bearer ${process.env.AGENTFLOW_API_KEY}`
      }
    })
    return await response.json()
  }
})

// Step 3: Send via Gmail
export default defineComponent({
  props: {
    gmail: {
      type: "app",
      app: "gmail",
    }
  },
  async run({ steps, $ }) {
    const { totalChats, totalTokens, topUsers } = steps.fetch_data.$return_value
    
    await $.send.email({
      to: 'team@agentflow.com',
      subject: 'Daily AgentFlow Summary',
      body: `
        Total Chats: ${totalChats}
        Total Tokens: ${totalTokens}
        Top Users: ${topUsers.join(', ')}
      `
    })
  }
})
```

### Example 3: Sync Chat to Notion

**Trigger:** HTTP webhook  
**Action:** Create Notion page

```typescript
// When chat is completed
async function markChatComplete(chatId: string) {
  const chat = await getChat(chatId)
  
  // Trigger workflow to save to Notion
  await fetch(process.env.PIPEDREAM_NOTION_SYNC_URL!, {
    method: 'POST',
    body: JSON.stringify({
      chatId,
      title: chat.title,
      messages: chat.messages,
      createdAt: chat.createdAt,
    })
  })
}
```

**Pipedream Workflow:**
```javascript
// Step 1: HTTP Trigger

// Step 2: Create Notion page
export default defineComponent({
  props: {
    notion: {
      type: "app",
      app: "notion",
    }
  },
  async run({ steps, $ }) {
    const { chatId, title, messages, createdAt } = steps.trigger.event.body
    
    await $.send.http({
      url: 'https://api.notion.com/v1/pages',
      headers: {
        'Authorization': `Bearer ${this.notion.$auth.oauth_access_token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      data: {
        parent: { database_id: process.env.NOTION_DATABASE_ID },
        properties: {
          'Title': { title: [{ text: { content: title } }] },
          'Chat ID': { rich_text: [{ text: { content: chatId } }] },
          'Created': { date: { start: createdAt } },
        },
        children: messages.map(msg => ({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{ text: { content: `${msg.role}: ${msg.content}` } }]
          }
        }))
      }
    })
  }
})
```

---

## Environment Variables

Add to `.env.local`:

```bash
# Pipedream
PIPEDREAM_API_KEY=pd_sec_...                    # Secret key (backend)
NEXT_PUBLIC_PIPEDREAM_PUBLISHABLE_KEY=pd_pub_... # Publishable key (frontend)
PIPEDREAM_PROJECT_ID=prj_...                    # Your project ID

# Workflow URLs (created in Pipedream dashboard)
PIPEDREAM_CHAT_NOTIFY_URL=https://eowx123.m.pipedream.net
PIPEDREAM_NOTION_SYNC_URL=https://eowx456.m.pipedream.net
```

---

## Migration Timeline

**Total Time:** 5-7 days

### Day 1: Setup
- Create Pipedream account
- Install SDK
- Create backend client
- Test basic connection

### Day 2-3: Core Integration
- Build connect flow
- Add OAuth popups
- Store connections in Supabase
- Test Slack + Gmail

### Day 4-5: Workflows
- Create 5-10 essential workflows
- Test action execution
- Add error handling

### Day 6-7: UI & Polish
- Build integrations page
- Add workflow triggers to chat
- Test end-to-end flows
- Documentation

---

## Next Steps

1. ✅ Review this guide with team
2. ✅ Create Pipedream account
3. ✅ Set up test workflows
4. ✅ Begin Phase 1 implementation
5. ✅ Test with Slack integration first

---

**Document Version:** 1.0  
**Last Updated:** November 2, 2025  
**Priority:** HIGH - Phase 3 Migration
