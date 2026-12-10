#!/bin/bash

echo "🚀 Initializing AgentFlow..."

# Check if .env.local exists
if [ ! -f .env.local ]; then
    echo "📝 Creating .env.local from template..."
    cat > .env.local << 'ENVEOF'
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://aivddofhdsdwkfdaeqms.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpdmRkb2ZoZHNkd2tmZGFlcW1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjIxMDI5NTUsImV4cCI6MjA3NzY3ODk1NX0.1mk7u_lB4nDhEO1sAt3b5tm2vHvThvqENmbUcdtxJGM
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpdmRkb2ZoZHNkd2tmZGFlcW1zIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MjEwMjk1NSwiZXhwIjoyMDc3Njc4OTU1fQ.ZrokVGXWgzBvyU0o7UF0N3udv_cTUVHuQHPk8gyLKpg

# Portkey AI Gateway (Multi-modal AI Gateway)
PORTKEY_API_KEY=+X1qoddlPp9a5qfjokL4YTMO+fuA
PORTKEY_VIRTUAL_KEY_OPENAI=openai-prod-a5528d
PORTKEY_VIRTUAL_KEY_AWS=aws-prod-2095a3
PORTKEY_VIRTUAL_KEY_GROQ=groq-prod-cfefa4
PORTKEY_VIRTUAL_KEY_OPENROUTER=openrouter-prod-555c0a

# Pipedream Workflow Automation
PIPEDREAM_PROJECT_ID=proj_rKs32DK
PIPEDREAM_CLIENT_ID=yIXGfrbiYejFYW0do5Vde612_u3l8lNJYZ_mTiSBMkY
PIPEDREAM_CLIENT_SECRET=FdZqzJsihGMlgPGK6TWzLaG2CfkbAOnAt5WyYDYU1CE
PIPEDREAM_ENVIRONMENT=production

# EXA API (Search Engine - Primary)
EXA_API_KEY=20b409d1-5602-4fac-826b-3fbab79cdd20

# AI Tools (Optional - Add if you have these)
FAL_KEY=your-fal-key

# OpenAI (Optional - for embeddings if not using Portkey)
OPENAI_API_KEY=your-openai-api-key

# App URL (for OAuth callbacks)
NEXT_PUBLIC_APP_URL=http://localhost:3000
ENVEOF
    echo "✅ .env.local created!"
else
    echo "✅ .env.local already exists"
fi

# Check if dependencies are installed
if [ ! -d node_modules ]; then
    echo "📦 Installing dependencies..."
    pnpm install
else
    echo "✅ Dependencies already installed"
fi

# Check Node version
NODE_VERSION=$(node -v 2>/dev/null || echo "not found")
echo "📌 Node.js version: $NODE_VERSION"

# Check pnpm version
PNPM_VERSION=$(pnpm -v 2>/dev/null || echo "not found")
echo "📌 pnpm version: $PNPM_VERSION"

echo ""
echo "🎉 Initialization complete!"
echo ""
echo "📋 Next steps:"
echo "1. Review .env.local and update any placeholder values"
echo "2. Run database migrations in Supabase Dashboard → SQL Editor:"
echo "   - database/schema.sql"
echo "   - database/rag_functions.sql"
echo "3. Create storage bucket 'knowledge-files' in Supabase"
echo "4. Enable Realtime for: chats, messages, agent_executions, workflow_executions"
echo "5. Run 'pnpm dev' to start the development server"
echo ""
