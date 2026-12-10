import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { fetchActionsForApp, fetchTriggersForApp, storeAppConfiguration } from "@/lib/pipedream-util"

export const maxDuration = 60

/**
 * OPTIONS /api/integrations/pipedream/store
 * Handle preflight CORS requests
 */
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

/**
 * POST /api/integrations/pipedream/store
 * Store a Pipedream connection in Supabase and auto-fetch actions/triggers
 */
export async function POST(request: NextRequest) {
  try {
    // Validate request has body
    const contentType = request.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      console.error('[Store] Invalid content-type:', contentType)
      return NextResponse.json(
        { error: "Content-Type must be application/json" },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Parse JSON body
    let body
    try {
      const text = await request.text()
      if (!text || text.trim() === '') {
        console.error('[Store] Empty request body')
        return NextResponse.json(
          { error: "Request body is empty. Expected JSON with app_id, app_name, account_id" },
          { status: 400 }
        )
      }
      body = JSON.parse(text)
    } catch (error) {
      console.error('[Store] JSON parse error:', error)
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      )
    }

    const { app_id, app_name, account_id, account_data, status = "active" } = body

    if (!app_id || !app_name || !account_id) {
      console.error('[Store] Missing required fields:', { app_id, app_name, account_id })
      return NextResponse.json(
        { error: "app_id, app_name, and account_id are required" },
        { status: 400 }
      )
    }

    // If disconnecting, account_id can be null/empty
    if (status === "active" && !account_id) {
      return NextResponse.json(
        { error: "account_id is required for active integrations" },
        { status: 400 }
      )
    }

    // Get user's default workspace
    const { data: workspaces } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', user.id)
      .limit(1)

    const workspaceId = workspaces?.[0]?.id

    if (!workspaceId) {
      return NextResponse.json({ error: "No workspace found" }, { status: 400 })
    }

    // Check if integration already exists for this user and app
    const { data: existing } = await supabase
      .from('integrations')
      .select('id, account_id')
      .eq('user_id', user.id)
      .eq('app_id', app_id)
      .single()

    let integrationData

    if (existing) {
      // Update existing integration
      // If disconnecting, clear account_id and account_data
      const updateData: any = {
        status,
        connected_at: status === 'active' ? new Date().toISOString() : null,
        disconnected_at: status === 'disconnected' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      };

      if (status === 'active') {
        updateData.account_id = account_id;
        updateData.account_data = account_data || {};
      } else {
        // When disconnecting, keep account_id to track which account was disconnected
        // This allows us to filter out these accounts when reloading from Pipedream
        // Priority: 1) Use provided account_id, 2) Preserve existing account_id from database
        if (account_id !== undefined && account_id !== null) {
          // Use the provided account_id
          updateData.account_id = account_id;
          console.log(`✅ Disconnecting: Setting account_id to ${account_id}`);
        } else if (existing.account_id) {
          // Preserve existing account_id if no new one provided
          console.log(`ℹ️ Disconnecting: Preserving existing account_id ${existing.account_id}`);
          // Don't update account_id - keep existing (it's already in the record)
        } else {
          console.log(`⚠️ Disconnecting: No account_id available (provided: ${account_id}, existing: ${existing.account_id})`);
        }
        // Always clear account_data for security/privacy when disconnecting
        updateData.account_data = null;
      }

      const { data, error } = await supabase
        .from('integrations')
        .update(updateData)
        .eq('id', existing.id)
        .select()
        .single()

      if (error) throw error
      integrationData = data
    } else {
      // Create new integration
      const { data, error } = await supabase
        .from('integrations')
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          app_id,
          app_name,
          account_id,
          account_data: account_data || {},
          status,
          connected_at: status === 'active' ? new Date().toISOString() : null,
        })
        .select()
        .single()

      if (error) throw error
      integrationData = data
      
      // Auto-sync actions/triggers asynchronously for NEW connections only
      if (!existing && status === 'active') {
        console.log(`[Store] 🚀 Triggering async auto-sync for NEW connection: ${app_name}`)
        // Run sync in background without blocking the response
        setImmediate(async () => {
          try {
            console.log(`[Store] 🔄 Background sync started for ${app_name}...`)
            const [actions, triggers] = await Promise.all([
              fetchActionsForApp(app_id),
              fetchTriggersForApp(app_id),
            ])

            console.log(`[Store] Found ${actions.length} actions, ${triggers.length} triggers`)

            // Store all actions (disabled by default)
            for (const action of actions) {
              try {
                await storeAppConfiguration(
                  supabase,
                  integrationData.id,
                  'action',
                  action.key,
                  action.name || action.key,
                  action,
                  false
                )
              } catch (err) {
                console.error(`[Store] Error storing action ${action.key}:`, err)
              }
            }

            // Store all triggers (disabled by default)
            for (const trigger of triggers) {
              try {
                await storeAppConfiguration(
                  supabase,
                  integrationData.id,
                  'trigger',
                  trigger.key,
                  trigger.name || trigger.key,
                  trigger,
                  false
                )
              } catch (err) {
                console.error(`[Store] Error storing trigger ${trigger.key}:`, err)
              }
            }

            console.log(`[Store] ✅ Background sync complete: ${actions.length} actions, ${triggers.length} triggers`)
          } catch (err) {
            console.error('[Store] Background sync error:', err)
          }
        })
      }
    }

    return NextResponse.json(
      { integration: integrationData },
      { status: existing ? 200 : 201 }
    )
  } catch (error: any) {
    console.error('Error storing Pipedream integration:', error)
    return NextResponse.json(
      { error: "Failed to store integration", details: error.message },
      { status: 500 }
    )
  }
}
