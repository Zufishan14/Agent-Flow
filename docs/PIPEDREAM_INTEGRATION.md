# Pipedream Integration Guide

## Overview

AgentFlow now integrates with **Pipedream**, giving you access to **2,800+ apps** and their actions for creating powerful automation workflows.

## Features

✅ **Browse 2,800+ Apps** - Explore integrations from Slack, Gmail, Notion, Jira, GitHub, and more  
✅ **View Actions** - See all available actions for each app  
✅ **OAuth Authentication** - Secure connection to your Pipedream account  
✅ **Workflow Management** - View and manage your existing workflows  
✅ **Create Tasks** - Build automated workflows using Pipedream's visual builder

## Setup

### 1. Get Pipedream Credentials

1. Go to [Pipedream Dashboard](https://pipedream.com/accounts)
2. Navigate to **Settings** → **OAuth Apps**
3. Create a new OAuth application
4. Set the **Redirect URI** to: `http://localhost:3000/api/pipedream/callback` (or your production URL)
5. Copy your credentials:
   - Project ID
   - Client ID
   - Client Secret

### 2. Configure Environment Variables

Add these to your `.env.local`:

```bash
# Pipedream Workflow Automation
PIPEDREAM_PROJECT_ID=proj_xxxxxxxxxx
PIPEDREAM_CLIENT_ID=your_client_id_here
PIPEDREAM_CLIENT_SECRET=your_client_secret_here
PIPEDREAM_ENVIRONMENT=production
```

### 3. Start the App

```bash
pnpm dev
```

## Usage

### Accessing Workflows

1. Click **Workflows** in the sidebar navigation
2. Click **"Connect Pipedream Account"** to authenticate
3. Authorize the app in the popup window
4. You'll be redirected back to the workflows page

### Browsing Apps

1. After authentication, click the **"Browse Apps"** tab
2. Use the search bar to find specific apps
3. Click on any app card to view its available actions
4. Each action shows:
   - Name and description
   - Operation type (e.g., `create`, `update`, `search`)

### Creating Workflows

Currently, you can:
- ✅ Browse all 2,800+ Pipedream apps
- ✅ View actions for each app
- ✅ See your existing workflows from Pipedream
- 🚧 Create new workflows (coming soon - will use Pipedream's workflow builder)

## Architecture

### Client (`lib/pipedream-client.ts`)

The `PipedreamClient` class handles:
- OAuth authentication flow
- Fetching apps and actions
- Managing workflows
- Connected account management

### API Routes

```
/api/pipedream/
├── auth/              # Initiate OAuth flow
├── callback/          # Handle OAuth callback
├── apps/              # List all apps
│   └── [slug]/actions # Get actions for specific app
└── workflows/         # List/create workflows
```

### Components

```
components/dashboard/
└── workflows-content.tsx  # Main workflows UI
    ├── Browse Apps tab
    ├── My Workflows tab
    └── Action viewer dialog
```

### Pages

```
app/dashboard/workflows/page.tsx  # Workflows page
```

## API Examples

### Get All Apps

```typescript
const response = await fetch('/api/pipedream/apps?page=1&limit=100')
const { data, page_info } = await response.json()

// data is PipedreamApp[]
```

### Get App Actions

```typescript
const response = await fetch('/api/pipedream/apps/slack/actions')
const { actions } = await response.json()

// actions is PipedreamAction[]
```

### List Workflows

```typescript
const response = await fetch('/api/pipedream/workflows')
const { workflows } = await response.json()

// workflows is PipedreamWorkflow[]
```

### Create Workflow

```typescript
const response = await fetch('/api/pipedream/workflows', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'My Workflow',
    description: 'Automate something',
    steps: [
      // Workflow steps configuration
    ]
  })
})
const { workflow } = await response.json()
```

## Data Types

### PipedreamApp

```typescript
interface PipedreamApp {
  id: string
  name: string
  name_slug: string
  description: string
  img_src?: string
  categories?: string[]
  auth_type?: string
}
```

### PipedreamAction

```typescript
interface PipedreamAction {
  key: string
  name: string
  description: string
  operation: {
    type: string  // e.g., "create", "update", "search"
  }
}
```

### PipedreamWorkflow

```typescript
interface PipedreamWorkflow {
  id: string
  name: string
  description?: string
  active: boolean
  created_at: string
  updated_at: string
}
```

## Authentication Flow

1. User clicks "Connect Pipedream Account"
2. App calls `GET /api/pipedream/auth` to get authorization URL
3. User is redirected to Pipedream's OAuth page
4. User authorizes the app
5. Pipedream redirects to `GET /api/pipedream/callback?code=...`
6. App exchanges code for access token
7. Token is stored as httpOnly cookie
8. User is redirected back to workflows page

## Security

- Access tokens are stored as **httpOnly cookies** (not accessible via JavaScript)
- Tokens expire after 30 days
- All API requests require authentication
- HTTPS enforced in production

## Troubleshooting

### "Not authenticated with Pipedream"

**Solution:** Click "Connect Pipedream Account" to re-authenticate

### Apps not loading

**Solution:** 
1. Check that environment variables are set correctly
2. Verify your Pipedream credentials are valid
3. Check browser console for errors

### OAuth callback error

**Solution:**
1. Ensure redirect URI in Pipedream matches exactly
2. Development: `http://localhost:3000/api/pipedream/callback`
3. Production: `https://yourdomain.com/api/pipedream/callback`

## Popular Apps Available

Some of the 2,800+ apps you can connect:

**Communication**
- Slack, Discord, Microsoft Teams, Telegram

**Productivity**
- Gmail, Outlook, Google Calendar, Notion, Airtable

**Development**
- GitHub, GitLab, Jira, Linear, Vercel

**CRM & Sales**
- Salesforce, HubSpot, Pipedrive, Zendesk

**Marketing**
- Mailchimp, SendGrid, Twilio, Stripe

**Data & Storage**
- Google Drive, Dropbox, AWS S3, MongoDB

And many more!

## Roadmap

- [x] OAuth authentication
- [x] Browse 2,800+ apps
- [x] View app actions
- [x] List existing workflows
- [ ] Visual workflow builder
- [ ] Trigger workflows from chat
- [ ] Workflow templates
- [ ] Workflow scheduling
- [ ] Event triggers
- [ ] Advanced action filtering

## Resources

- [Pipedream Documentation](https://pipedream.com/docs)
- [Pipedream API Reference](https://pipedream.com/docs/api/rest/)
- [Available Apps](https://pipedream.com/apps)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review the [Pipedream API docs](https://pipedream.com/docs/api/rest/)
3. Check browser console for detailed error messages
