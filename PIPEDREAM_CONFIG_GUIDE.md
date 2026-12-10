# Pipedream Integration Configuration System

Complete implementation guide for managing Pipedream app actions and triggers in your AgentFlow application.

## 📋 Overview

This system allows users to:
- **Connect** Pipedream apps via OAuth
- **View** all available actions and triggers for each connected app
- **Toggle** actions/triggers on/off individually
- **Store** configuration persistently in Supabase
- **Use** enabled actions/triggers in AI agents later

## 🏗️ Architecture

### Database Schema (Supabase)

#### `integrations` Table
Stores connected Pipedream app accounts:

```sql
id UUID PRIMARY KEY
user_id UUID (FK to auth.users)
workspace_id UUID (FK to workspaces)
app_id TEXT (Pipedream app slug, e.g., 'slack')
app_name TEXT (Human-readable name, e.g., 'Slack')
account_id TEXT (Pipedream account ID)
account_data JSONB (Full account object from Pipedream)
status TEXT (active/inactive/disconnected/error)
connected_at TIMESTAMP
disconnected_at TIMESTAMP
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### `app_configurations` Table
Stores enabled/disabled actions and triggers:

```sql
id UUID PRIMARY KEY
integration_id UUID (FK to integrations)
configuration_type TEXT (action/trigger)
config_key TEXT (Action/trigger key from Pipedream)
config_name TEXT (Human-readable name)
config_data JSONB (Full action/trigger metadata)
is_enabled BOOLEAN (Toggle state)
created_at TIMESTAMP
updated_at TIMESTAMP
```

### File Structure

```
lib/
├── pipedream-util.ts           # Core utility functions
├── pipedream-client.ts         # Existing Pipedream API client

app/api/
├── integrations/
│   ├── [slug]/
│   │   ├── route.ts            # GET actions/triggers
│   │   └── configure/
│   │       └── route.ts        # POST toggle config
│   └── pipedream/
│       └── store/
│           └── route.ts        # Store integration on connect

app/dashboard/integrations/
├── [slug]/
│   └── [accountId]/
│       └── page.tsx            # Configure page UI

supabase/migrations/
└── 20250103_add_integrations_tables.sql
```

## 🚀 Setup Instructions

### 1. Run Database Migration

```bash
# Apply the migration to create tables
cd /Users/anujdwivedi/Desktop/kroolo/nega/agent_flow

# Using Supabase CLI
supabase db push

# OR manually via Supabase Dashboard
# Copy contents of supabase/migrations/20250103_add_integrations_tables.sql
# Paste into SQL Editor and execute
```

### 2. Verify Environment Variables

Ensure these are set in `.env.local`:

```bash
PIPEDREAM_PROJECT_ID=your_project_id
PIPEDREAM_CLIENT_ID=your_client_id
PIPEDREAM_CLIENT_SECRET=your_client_secret
PIPEDREAM_ENVIRONMENT=production

NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

### 3. Update Supabase Database Types (Optional)

```bash
# Generate fresh TypeScript types from Supabase
pnpm supabase gen types typescript --project-id YOUR_PROJECT_ID > lib/supabase/database.types.ts
```

## 🎯 How It Works

### User Flow

1. **Connect an App**
   - User clicks "Connect" on an app (e.g., Slack)
   - Pipedream OAuth flow completes
   - Integration stored in `integrations` table
   - Status: `active`

2. **Configure Actions/Triggers**
   - User clicks "Configure" dropdown menu item
   - Navigates to `/dashboard/integrations/slack/account_xyz`
   - System fetches:
     - All available actions from Pipedream API
     - All available triggers from Pipedream API
     - Existing configurations from Supabase
   - UI displays actions/triggers with toggle switches

3. **Toggle Action/Trigger**
   - User flips switch to enable/disable
   - POST to `/api/integrations/slack/configure`
   - Configuration stored/updated in `app_configurations` table
   - UI updates immediately with optimistic updates

4. **Use in Agents (Future)**
   - Query `app_configurations` WHERE `is_enabled = true`
   - Show only enabled actions/triggers to AI agents
   - Execute actions via Pipedream API

### API Endpoints

#### GET `/api/integrations/[slug]?accountId=xxx`
Fetches integration details with actions/triggers.

**Request:**
```bash
GET /api/integrations/slack?accountId=pd_abc123
```

**Response:**
```json
{
  "integration": {
    "id": "uuid",
    "app_id": "slack",
    "app_name": "Slack",
    "account_id": "pd_abc123",
    "status": "active"
  },
  "actions": [
    {
      "key": "slack-send-message",
      "name": "Send Message to Channel",
      "description": "Post a message to a Slack channel",
      "config": {
        "id": "config-uuid",
        "is_enabled": true
      }
    }
  ],
  "triggers": [
    {
      "key": "slack-new-message",
      "name": "New Message",
      "description": "Triggers when a new message is posted",
      "config": null
    }
  ]
}
```

#### POST `/api/integrations/[slug]/configure`
Toggle or store action/trigger configuration.

**Request:**
```json
{
  "accountId": "pd_abc123",
  "configurationType": "action",
  "configKey": "slack-send-message",
  "configName": "Send Message to Channel",
  "configData": { /* full action metadata */ },
  "isEnabled": true,
  "configurationId": "uuid" // optional, for updates
}
```

**Response:**
```json
{
  "configuration": {
    "id": "uuid",
    "integration_id": "uuid",
    "configuration_type": "action",
    "config_key": "slack-send-message",
    "config_name": "Send Message to Channel",
    "is_enabled": true,
    "created_at": "2025-01-03T...",
    "updated_at": "2025-01-03T..."
  }
}
```

## 🔧 Key Functions

### `lib/pipedream-util.ts`

#### `fetchActionsForApp(appSlug, connectToken)`
Fetches all actions for a Pipedream app.

```typescript
const actions = await fetchActionsForApp('slack', token)
// Returns: Array<{ key, name, description, operation }>
```

#### `fetchTriggersForApp(appSlug, connectToken)`
Fetches all triggers for a Pipedream app.

```typescript
const triggers = await fetchTriggersForApp('slack', token)
// Returns: Array<{ key, name, description, operation }>
```

#### `storeAppConfiguration(supabase, integrationId, type, key, name, data, enabled)`
Stores or updates a configuration.

```typescript
await storeAppConfiguration(
  supabase,
  'integration-uuid',
  'action',
  'slack-send-message',
  'Send Message',
  { /* metadata */ },
  true
)
```

#### `toggleConfiguration(supabase, configurationId, isEnabled)`
Toggles enable state of an existing configuration.

```typescript
await toggleConfiguration(supabase, 'config-uuid', false)
```

#### `getIntegrationConfigurations(supabase, integrationId, type?)`
Fetches all configurations for an integration.

```typescript
const configs = await getIntegrationConfigurations(
  supabase,
  'integration-uuid',
  'action' // optional filter
)
```

## 🎨 UI Components

### Configure Page Features

1. **Header with Back Button**
   - Navigate back to integrations list
   - Shows app name and connection status

2. **Stats Cards**
   - Total actions available
   - Total triggers available
   - Account ID display

3. **Tabs for Actions/Triggers**
   - Separate tabs for better organization
   - Count badges on tab labels

4. **Action/Trigger Cards**
   - Toggle switch for enable/disable
   - Visual feedback when enabled (border highlight)
   - Loading state during toggle
   - Description text

### Example Usage

```typescript
// In your AI agent code
const { data: enabledActions } = await supabase
  .from('app_configurations')
  .select('*')
  .eq('integration_id', integrationId)
  .eq('configuration_type', 'action')
  .eq('is_enabled', true)

// Use these actions in your agent
for (const action of enabledActions) {
  console.log(`Available action: ${action.config_name}`)
  // Execute via Pipedream API using action.config_key
}
```

## 🔒 Security

### Row Level Security (RLS)

All tables have RLS enabled with policies:

**integrations**
- Users can only access their own integrations
- Filtered by `user_id = auth.uid()`

**app_configurations**
- Users can access configs for their integrations
- Filtered via JOIN on integrations table

### Authentication

- All API routes check `supabase.auth.getUser()`
- Returns 401 if unauthorized
- Connect tokens are short-lived (5 minutes)
- Auto-refresh mechanism in frontend

## 📊 Usage Examples

### Querying Enabled Actions for an Agent

```typescript
import { createClient } from '@/lib/supabase/server'
import { getIntegrationConfigurations } from '@/lib/pipedream-util'

// Get all enabled actions for user's Slack integration
const supabase = await createClient()
const { data: integration } = await supabase
  .from('integrations')
  .select('id')
  .eq('app_id', 'slack')
  .eq('status', 'active')
  .single()

const enabledActions = await getIntegrationConfigurations(
  supabase,
  integration.id,
  'action'
).then(configs => configs.filter(c => c.is_enabled))

console.log('Enabled Slack actions:', enabledActions.map(a => a.config_name))
```

### Executing a Pipedream Action

```typescript
import { executeAction } from '@/lib/pipedream-util'

// Send a Slack message using configured action
const result = await executeAction(
  'slack-send-message',
  userId,
  accountId,
  {
    channel: 'general',
    text: 'Hello from AI Agent!'
  },
  connectToken
)

console.log('Message sent:', result)
```

## 🧪 Testing

### Manual Testing Steps

1. **Test Connection Flow**
   ```bash
   # 1. Go to /dashboard/integrations
   # 2. Click "Connect" on any app
   # 3. Complete OAuth flow
   # 4. Verify integration appears as "Connected"
   ```

2. **Test Configure Page**
   ```bash
   # 1. Click "Configure" from dropdown on connected app
   # 2. Verify actions and triggers load
   # 3. Toggle an action ON
   # 4. Refresh page - verify it's still ON
   # 5. Toggle OFF - verify it updates
   ```

3. **Test Database Storage**
   ```sql
   -- Check integrations table
   SELECT * FROM integrations WHERE user_id = 'your-user-id';

   -- Check configurations
   SELECT * FROM app_configurations 
   WHERE integration_id = 'your-integration-id';
   ```

## 🐛 Troubleshooting

### Common Issues

**Actions/Triggers Not Loading**
- Check Pipedream API credentials in `.env.local`
- Verify `PIPEDREAM_PROJECT_ID` is correct
- Check browser console for API errors
- Ensure connect token is not expired

**Toggle Not Persisting**
- Check Supabase RLS policies are applied
- Verify user authentication is working
- Check database logs in Supabase dashboard
- Ensure `integration_id` is valid

**Configure Page 404**
- Verify `accountId` is correct
- Check integration exists in database
- Ensure app slug matches Pipedream slug

## 📝 Next Steps

### Future Enhancements

1. **Agent Integration**
   - Query enabled actions in agent executor
   - Show only enabled tools to AI
   - Execute via Pipedream API

2. **Bulk Toggle**
   - Enable/disable all actions at once
   - Category-based toggles

3. **Configuration Parameters**
   - Store default parameters for actions
   - Pre-fill common values

4. **Usage Analytics**
   - Track which actions are used most
   - Show execution history

5. **Search & Filter**
   - Search actions by name
   - Filter by category/type

## 🎉 Conclusion

You now have a complete Pipedream integration configuration system with:

✅ Database schema for storing integrations and configurations  
✅ API endpoints for fetching and toggling actions/triggers  
✅ Beautiful UI for managing configurations  
✅ Utility functions for easy integration  
✅ Security via RLS policies  
✅ Full type safety with TypeScript

The system is ready to use! Users can connect apps, configure which actions/triggers to enable, and your AI agents can query the enabled configurations to provide dynamic tool access.
