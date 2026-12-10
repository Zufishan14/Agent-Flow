#!/bin/bash

# Apply OAuth tokens migration to Supabase
# Usage: ./apply-migration.sh

echo "🚀 Applying OAuth tokens migration..."

# Extract database password from .env.local
DB_PASSWORD=$(grep SUPABASE_DB_PASSWORD .env.local | cut -d '=' -f2 | tr -d '"' | xargs)

if [ -z "$DB_PASSWORD" ]; then
    echo "❌ Error: SUPABASE_DB_PASSWORD not found in .env.local"
    exit 1
fi

# PostgreSQL connection string
POSTGRES_URL="postgresql://postgres:${DB_PASSWORD}@db.uzbozldsdzsfytsteqlb.supabase.co:5432/postgres?sslmode=require"

echo "📝 Running migration..."

psql "$POSTGRES_URL" -f supabase/migrations/003_create_oauth_tokens_table.sql

if [ $? -eq 0 ]; then
    echo "✅ Migration applied successfully!"
    echo ""
    echo "Next steps:"
    echo "1. Start your dev server: pnpm dev"
    echo "2. Go to http://localhost:3001/dashboard/integrations"
    echo "3. Click 'Connect' on Pipedream"
    echo "4. Complete OAuth flow"
else
    echo "❌ Migration failed. Please check the error above."
    exit 1
fi
