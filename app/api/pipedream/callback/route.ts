import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"

export const maxDuration = 60

// Handle OAuth callback
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get("code")
    
    if (!code) {
      return NextResponse.redirect(new URL("/dashboard/workflows?error=no_code", request.url))
    }

    const client = new PipedreamClient()
    const redirectUri = `${request.nextUrl.origin}/api/pipedream/callback`
    
    const tokens = await client.exchangeCodeForToken(code, redirectUri)
    
    // Store tokens in session/cookie (implement based on your auth system)
    // For now, redirect to workflows page with success
    const response = NextResponse.redirect(new URL("/dashboard/workflows?auth=success", request.url))
    
    // Set token as httpOnly cookie
    response.cookies.set("pipedream_access_token", tokens.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    })
    
    if (tokens.refresh_token) {
      response.cookies.set("pipedream_refresh_token", tokens.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30, // 30 days
      })
    }
    
    return response
  } catch (error) {
    console.error("[Pipedream Callback] Error:", error)
    return NextResponse.redirect(
      new URL("/dashboard/workflows?error=auth_failed", request.url)
    )
  }
}
