import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 30 // 30 seconds max

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ connections: [] }, { status: 200 })
    }

    // Get OAuth tokens (primary source for Pipedream)
    const { data: oauthTokens } = await supabase
      .from('user_oauth_tokens')
      .select('*')
      .eq('user_id', user.id)

    // Get legacy integrations (for backwards compatibility)
    const { data: integrations } = await supabase
      .from('integrations')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')

    // Format OAuth tokens as connections
    const oauthConnections = (oauthTokens || []).map((token: any) => ({
      id: token.id,
      appId: token.provider,
      appName: token.provider.charAt(0).toUpperCase() + token.provider.slice(1),
      status: 'active',
      connectedAt: token.created_at,
    }))

    // Format legacy integrations
    const legacyConnections = (integrations || []).map((int: any) => ({
      id: int.id,
      appId: int.app_id,
      appName: int.app_name,
      status: int.status,
      connectedAt: int.connected_at,
    }))

    // Merge and deduplicate by appId (OAuth tokens take precedence)
    const allConnections = [...oauthConnections, ...legacyConnections]
    const uniqueConnections = Array.from(
      new Map(allConnections.map(conn => [conn.appId, conn])).values()
    )

    return NextResponse.json({ connections: uniqueConnections })
  } catch (error) {
    console.error('Error fetching connections:', error)
    return NextResponse.json({ connections: [] }, { status: 200 })
  }
}
