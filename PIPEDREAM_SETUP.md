# Pipedream Integration Setup Guide

This guide will help you set up Pipedream integrations in your AgentFlow application.

## What You Get

- ✅ Connect to 1000+ third-party apps (Slack, Google Drive, Jira, etc.)
- ✅ OAuth authentication flow handled automatically
- ✅ Secure credential storage in Supabase
- ✅ Real-time connection status
- ✅ Beautiful UI for managing integrations

## Setup Steps

### 1. Get Pipedream API Key

1. Go to [https://pipedream.com](https://pipedream.com) and sign up
2. Navigate to **Settings** → **API Keys**
3. Create a new API key
4. Copy the API key

### 2. Add Environment Variables

Add these to your `.env.local` file:

```bash
PIPEDREAM_API_KEY=your_pipedream_api_key_here
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

### 3. Run Supabase Migration

If you're using Supabase CLI locally:

```bash
supabase migration up
```

Or run the SQL migration manually in your Supabase dashboard:
- Go to SQL Editor in Supabase dashboard
- Copy the contents of `supabase/migrations/001_integrations.sql`
- Execute the SQL

### 4. Update Integration Names

The integration component uses the constants from `lib/knowledge-constants.ts`. The available integrations are:

- Google Drive
- Slack
- Confluence
- Jira
- Microsoft Teams
- Airtable
- Dropbox
- Zendesk
- Github
- Bitbucket
- Salesforce
- Hubspot

### 5. Test the Integration

1. Restart your dev server:
   ```bash
   pnpm dev
   ```

2. Navigate to `http://localhost:3002/dashboard/integrations`

3. Click **Connect** on any integration card

4. You'll see a Pipedream OAuth popup

5. After authentication, the integration status will update to "Connected"

6. Connected integrations are stored in your Supabase `integrations` table

## Architecture

```
┌─────────────────┐
│   Your App      │
│  (Frontend)     │
└────────┬────────┘
         │
         │ 1. Request token
         ▼
┌─────────────────┐
│   /api/pd       │
│  (Backend API)  │
└────────┬────────┘
         │
         │ 2. Generate token
         ▼
┌─────────────────┐
│   Pipedream     │
│   API           │
└────────┬────────┘
         │
         │ 3. OAuth flow
         ▼
┌─────────────────┐
│  3rd Party App  │
│ (Slack, etc.)   │
└────────┬────────┘
         │
         │ 4. Save credentials
         ▼
┌─────────────────┐
│   Supabase      │
│  (Database)     │
└─────────────────┘
```

## API Routes

### `POST /api/pd`
Generate a Pipedream connect token

**Request:**
```json
{
  "external_user_id": "user-123"
}
```

**Response:**
```json
{
  "token": "pd_oauth_token",
  "expires_at": "2024-01-01T00:00:00Z"
}
```

### `GET /api/pd?external_user_id=user-123`
List all connected accounts for a user

### `DELETE /api/pd`
Disconnect an integration

**Request:**
```json
{
  "external_user_id": "user-123",
  "accountId": "acc_123"
}
```

### `GET /api/integrations`
Get all integrations from Supabase (with auth)

### `POST /api/integrations`
Save integration to Supabase (with auth)

## Troubleshooting

### Token Generation Fails
- Check that `PIPEDREAM_API_KEY` is set correctly
- Verify the API key is valid at https://pipedream.com/settings/account

### OAuth Popup Blocked
- Allow popups for localhost in your browser
- Try using a different browser

### Integration Not Saving
- Check Supabase connection
- Verify `SUPABASE_SERVICE_ROLE_KEY` is correct
- Check browser console for errors
- Verify the migration ran successfully

### "Pipedream integration not configured yet" Error
This means:
1. The environment variables are not set, OR
2. The Pipedream API key is invalid

## Security Notes

- ✅ OAuth credentials are stored securely in Supabase
- ✅ Row Level Security (RLS) ensures users only see their own integrations
- ✅ API routes require authentication
- ✅ Tokens expire after 1 hour

## Next Steps

- Add more integration types in `lib/knowledge-constants.ts`
- Customize integration UI in `components/dashboard/integrations-content.tsx`
- Add webhook handlers for real-time updates
- Build automation workflows using connected apps

## Support

- Pipedream Docs: https://pipedream.com/docs
- Supabase Docs: https://supabase.com/docs
- AgentFlow Issues: [Create an issue on GitHub]
