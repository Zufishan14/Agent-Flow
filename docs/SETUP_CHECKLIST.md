# Setup Checklist for AgentFlow

## ✅ Completed

- [x] Environment variables documented
- [x] Portkey client updated for your virtual keys
- [x] Pipedream client updated for OAuth
- [x] Code supports all your providers

## ⏳ To Do

### 1. Environment Setup
- [ ] Create `.env.local` file with your credentials (see `ENV_SETUP.md`)
- [ ] Verify all environment variables are set

### 2. Supabase Setup
- [ ] Run `database/schema.sql` in Supabase SQL Editor
- [ ] Run `database/rag_functions.sql` in Supabase SQL Editor
- [ ] Create storage bucket `knowledge-files`
- [ ] Enable Realtime for: `chats`, `messages`, `agent_executions`, `workflow_executions`

### 3. OAuth Providers (Optional)
- [ ] Configure Google OAuth in Supabase
- [ ] Configure Microsoft OAuth in Supabase
- [ ] Set redirect URLs

### 4. Test Core Features
- [ ] Sign up with email
- [ ] Sign in
- [ ] Create a chat
- [ ] Test AI response
- [ ] Create an agent
- [ ] Upload knowledge file
- [ ] Test RAG search

### 5. Test Integrations
- [ ] Verify Portkey connection
- [ ] Test OpenAI models
- [ ] Test AWS Bedrock models
- [ ] Test Groq models
- [ ] Test OpenRouter models
- [ ] Connect Pipedream integration
- [ ] Create a workflow

## Quick Start Commands

```bash
# 1. Install dependencies
pnpm install

# 2. Create .env.local (copy from ENV_SETUP.md)
# ... create file manually ...

# 3. Run database migrations in Supabase
# ... use Supabase SQL Editor ...

# 4. Start dev server
pnpm dev

# 5. Visit http://localhost:3000
```

## Verification Tests

### Test Authentication
```
1. Go to http://localhost:3000/signup
2. Create account with email
3. Verify email (check Supabase Auth logs)
4. Sign in
5. Should redirect to /dashboard
```

### Test Chat
```
1. Go to /dashboard
2. Type a message
3. Verify AI response
4. Check Supabase - should see chat in `chats` table
```

### Test Agents
```
1. Go to /dashboard/assistants
2. Click "New Agent"
3. Fill in details
4. Create agent
5. Check Supabase - should see in `agents` table
```

### Test Knowledge Base
```
1. Go to /dashboard/integrations
2. Click "Knowledge Folder"
3. Create folder
4. Upload a file
5. Check Supabase Storage - should see file
```

## Troubleshooting

### Portkey Issues
- Verify `PORTKEY_API_KEY` is correct
- Check virtual keys match your Portkey dashboard
- Test with simple model call

### Supabase Issues
- Verify URL and keys in `.env.local`
- Check RLS policies are applied
- Verify storage bucket exists

### Pipedream Issues
- Verify OAuth credentials
- Check project ID matches dashboard
- Test API connection

## Support Files

- `ENV_SETUP.md` - Environment configuration
- `IMPLEMENTATION_COMPLETE.md` - Full feature list
- `README.md` - General documentation
- `COMPLETE_IMPLEMENTATION_GUIDE.md` - Detailed guide

