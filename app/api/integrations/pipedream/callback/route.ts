import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 60

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")

    if (error) {
      console.error("[Pipedream OAuth] Error:", error)
      return NextResponse.redirect(
        new URL(`/dashboard/settings?error=${encodeURIComponent(error)}`, request.url)
      )
    }

    if (!code || !state) {
      return NextResponse.redirect(
        new URL("/dashboard/settings?error=missing_params", request.url)
      )
    }

    // Decode state to get user ID
    let userId: string
    try {
      const decoded = JSON.parse(Buffer.from(state, "base64").toString())
      userId = decoded.userId
    } catch (e) {
      console.error("[Pipedream OAuth] Invalid state parameter")
      return NextResponse.redirect(
        new URL("/dashboard/settings?error=invalid_state", request.url)
      )
    }

    // Exchange code for access token
    const tokenResponse = await fetch("https://api.pipedream.com/v1/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        grant_type: "authorization_code",
        code,
        client_id: process.env.PIPEDREAM_CLIENT_ID,
        client_secret: process.env.PIPEDREAM_CLIENT_SECRET,
        redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/integrations/pipedream/callback`,
      }),
    })

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.json().catch(() => ({}))
      console.error("[Pipedream OAuth] Token exchange failed:", errorData)
      return NextResponse.redirect(
        new URL("/dashboard/settings?error=token_exchange_failed", request.url)
      )
    }

    const tokenData = await tokenResponse.json()
    const { access_token, refresh_token, expires_in, scope } = tokenData

    // Save token to Supabase
    const supabase = await createClient()
    
    // Calculate expiry time
    const expiresAt = expires_in 
      ? new Date(Date.now() + expires_in * 1000).toISOString()
      : null

    // Upsert token (will update if exists, insert if not)
    const { error: dbError } = await supabase
      .from("user_oauth_tokens")
      .upsert({
        user_id: userId,
        provider: "pipedream",
        access_token,
        refresh_token: refresh_token || null,
        token_type: "Bearer",
        expires_at: expiresAt,
        scope: scope || null,
        metadata: {
          connected_at: new Date().toISOString(),
        },
      }, {
        onConflict: "user_id,provider",
      })

    if (dbError) {
      console.error("[Pipedream OAuth] Database error:", dbError)
      return NextResponse.redirect(
        new URL("/dashboard/settings?error=database_error", request.url)
      )
    }

    // Success! Redirect back to integrations page
    return NextResponse.redirect(
      new URL("/dashboard/settings?success=pipedream_connected", request.url)
    )
  } catch (error) {
    console.error("[Pipedream OAuth] Unexpected error:", error)
    return NextResponse.redirect(
      new URL("/dashboard/settings?error=unexpected_error", request.url)
    )
  }
}
