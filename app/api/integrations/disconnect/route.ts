import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { connectionId, appId } = await request.json()

    if (!connectionId && !appId) {
      return NextResponse.json({ error: "Missing connection ID or app ID" }, { status: 400 })
    }

    // If appId is provided, try to delete OAuth token first (Pipedream uses this)
    if (appId) {
      const { error: oauthError } = await supabase
        .from('user_oauth_tokens')
        .delete()
        .eq('user_id', user.id)
        .eq('provider', appId)

      if (oauthError) {
        console.error("Error deleting OAuth token:", oauthError)
      } else {
        // Successfully deleted OAuth token
        return NextResponse.json({ success: true })
      }
    }

    // Fallback to legacy integrations table
    let query = supabase
      .from('integrations')
      .update({
        status: 'disconnected',
        disconnected_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', user.id)

    if (connectionId) {
      query = query.eq('id', connectionId)
    } else if (appId) {
      query = query.eq('app_id', appId)
    }

    const { error } = await query

    if (error) {
      console.error("Error disconnecting integration:", error)
      return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error disconnecting integration:", error)
    return NextResponse.json({ error: "Failed to disconnect" }, { status: 500 })
  }
}
