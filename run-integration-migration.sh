#!/bin/bash

# Pipedream Integration Configuration - Database Migration Script
# This script applies the integration tables migration to your Supabase database

set -e  # Exit on error

echo "🚀 Pipedream Integration Configuration - Database Migration"
echo "============================================================"
echo ""

# Check if migration file exists
MIGRATION_FILE="supabase/migrations/20250103_add_integrations_tables.sql"

if [ ! -f "$MIGRATION_FILE" ]; then
    echo "❌ Error: Migration file not found at $MIGRATION_FILE"
    echo "Please ensure you're running this script from the project root directory."
    exit 1
fi

echo "✅ Migration file found: $MIGRATION_FILE"
echo ""

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "⚠️  Supabase CLI not found."
    echo ""
    echo "You have two options to run the migration:"
    echo ""
    echo "Option 1: Install Supabase CLI (Recommended)"
    echo "  macOS: brew install supabase/tap/supabase"
    echo "  Other: https://supabase.com/docs/guides/cli"
    echo "  Then run: supabase db push"
    echo ""
    echo "Option 2: Manual Migration via Supabase Dashboard"
    echo "  1. Go to https://supabase.com/dashboard/project/_/sql"
    echo "  2. Copy the contents of $MIGRATION_FILE"
    echo "  3. Paste into the SQL Editor"
    echo "  4. Click 'Run'"
    echo ""
    exit 1
fi

echo "✅ Supabase CLI found"
echo ""

# Check if user is logged in
if ! supabase projects list &> /dev/null; then
    echo "⚠️  Not logged in to Supabase CLI"
    echo "Please run: supabase login"
    echo ""
    exit 1
fi

echo "✅ Authenticated with Supabase"
echo ""

# Check if project is linked
if [ ! -f ".supabase/config.toml" ]; then
    echo "⚠️  No Supabase project linked"
    echo ""
    echo "Please run:"
    echo "  supabase link --project-ref YOUR_PROJECT_REF"
    echo ""
    echo "Find your project ref at:"
    echo "  https://supabase.com/dashboard/project/_/settings/general"
    echo ""
    exit 1
fi

echo "✅ Supabase project linked"
echo ""

# Confirm before running migration
echo "📋 This migration will:"
echo "  • Create 'integrations' table"
echo "  • Create 'app_configurations' table"
echo "  • Add indexes for performance"
echo "  • Enable Row Level Security (RLS)"
echo "  • Add RLS policies for user access"
echo "  • Create update triggers"
echo ""

read -p "Do you want to proceed with the migration? (y/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Migration cancelled"
    exit 0
fi

echo ""
echo "🔄 Running migration..."
echo ""

# Run the migration
if supabase db push; then
    echo ""
    echo "✅ Migration completed successfully!"
    echo ""
    echo "📊 Next steps:"
    echo "  1. Verify tables in Supabase Dashboard:"
    echo "     https://supabase.com/dashboard/project/_/editor"
    echo ""
    echo "  2. Check environment variables in .env.local:"
    echo "     - PIPEDREAM_PROJECT_ID"
    echo "     - PIPEDREAM_CLIENT_ID"
    echo "     - PIPEDREAM_CLIENT_SECRET"
    echo "     - NEXT_PUBLIC_SUPABASE_URL"
    echo "     - NEXT_PUBLIC_SUPABASE_ANON_KEY"
    echo ""
    echo "  3. Start your dev server:"
    echo "     pnpm dev"
    echo ""
    echo "  4. Test the integration:"
    echo "     - Navigate to /dashboard/integrations"
    echo "     - Connect an app (e.g., Slack)"
    echo "     - Click Configure to manage actions/triggers"
    echo ""
    echo "📖 Full documentation: PIPEDREAM_CONFIG_GUIDE.md"
    echo ""
else
    echo ""
    echo "❌ Migration failed!"
    echo ""
    echo "Possible solutions:"
    echo "  1. Check your database connection"
    echo "  2. Verify you have permission to create tables"
    echo "  3. Review the error message above"
    echo "  4. Try running the SQL manually in Supabase Dashboard"
    echo ""
    exit 1
fi
