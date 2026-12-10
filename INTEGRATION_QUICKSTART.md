# Quick Start: Pipedream Integrations

## ✅ What's Already Set Up

All the code is ready! You just need to:

1. **Add your Pipedream credentials to `.env.local`:**

```bash
PIPEDREAM_PROJECT_ID=proj_rKs32DK
PIPEDREAM_CLIENT_ID=yIXGfrbiYejFYW0do5Vde612_u3l8lNJYZ_mTiSBMkY
PIPEDREAM_CLIENT_SECRET=FdZqzJsihGMlgPGK6TWzLaG2CfkbAOnAt5WyYDYU1CE
PIPEDREAM_ENVIRONMENT=production

# Your existing Supabase credentials
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

2. **Run the Supabase migration:**

Go to your Supabase dashboard → SQL Editor → Run this:

```sql
-- Copy the contents of supabase/migrations/001_integrations.sql
-- and execute it in the SQL Editor
```

Or if you have Supabase CLI:
```bash
supabase migration up
```

3. **Restart your dev server:**

```bash
pnpm dev
```

4. **Test it out!**

Go to `http://localhost:3002/dashboard/integrations` and click **Connect** on any app!

## How It Works

1. User clicks "Connect" on Slack (or any app)
2. Your app calls `/api/pd` to get a Pipedream token
3. Pipedream SDK opens OAuth popup
4. User authorizes the app
5. Credentials saved to Supabase
6. Integration shows as "Connected" ✅

## API Flow

```
Frontend (integrations-content.tsx)
    ↓ calls
/api/pd (generates token using client credentials)
    ↓ returns token
Pipedream SDK (opens OAuth popup)
    ↓ user authorizes
/api/integrations (saves to Supabase)
    ↓ success
UI updates to "Connected"
```

## Files Created

✅ `/app/api/pd/route.ts` - Pipedream token generation
✅ `/lib/knowledge-constants.ts` - Integration definitions  
✅ `/components/dashboard/integrations-content.tsx` - UI with Pipedream SDK
✅ `/components/dashboard/external-knowledge.tsx` - File/website uploads
✅ `/components/delete-source-modal.tsx` - Disconnect modal
✅ `/supabase/migrations/001_integrations.sql` - Database schema

## Next Steps

- The UI is ready and will show "Pipedream integration not configured yet" until you add the env vars
- Once configured, clicking "Connect" will trigger the real Pipedream OAuth flow
- Connected integrations will be saved in your Supabase `integrations` table
- You can disconnect integrations and they'll be marked as `status: 'disconnected'`

That's it! 🎉
