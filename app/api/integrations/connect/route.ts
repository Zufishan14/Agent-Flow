import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { appId, entityId, appName } = await request.json()

    if (!appId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Handle Pipedream OAuth flow
    if (appId === "pipedream") {
      const clientId = process.env.PIPEDREAM_CLIENT_ID
      const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/integrations/pipedream/callback`
      
      if (!clientId) {
        return NextResponse.json({ error: "Pipedream not configured" }, { status: 500 })
      }

      // Generate state parameter for security (store user.id)
      const state = Buffer.from(JSON.stringify({ userId: user.id })).toString('base64')

      const authUrl = new URL('https://api.pipedream.com/v1/oauth/authorize')
      authUrl.searchParams.append('client_id', clientId)
      authUrl.searchParams.append('redirect_uri', redirectUri)
      authUrl.searchParams.append('response_type', 'code')
      authUrl.searchParams.append('state', state)
      // Request necessary scopes for Pipedream
      authUrl.searchParams.append('scope', 'workflow:read workflow:write project:read')

      return NextResponse.json({
        redirectUrl: authUrl.toString(),
        provider: 'pipedream',
      })
    }

    // Handle other integrations (existing logic)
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

    // Check if integration exists
    const { data: existing } = await supabase
      .from('integrations')
      .select('id')
      .eq('user_id', user.id)
      .eq('app_id', appId)
      .single()

    if (existing) {
      await supabase
        .from('integrations')
        .update({
          status: 'pending',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
    } else {
      await supabase
        .from('integrations')
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          app_id: appId,
          app_name: appName || appId,
          status: 'pending',
          config: {},
        })
    }

    // Return redirect URL for OAuth flow
    const redirectUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard/integrations/callback?app=${appId}`

    return NextResponse.json({
      redirectUrl,
      connectionId: existing?.id || 'pending',
    })
  } catch (error) {
    console.error("Error connecting integration:", error)
    return NextResponse.json({ error: "Failed to initiate connection" }, { status: 500 })
  }
}
