import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"

export const maxDuration = 60

// Initialize OAuth flow
export async function GET(request: NextRequest) {
  try {
    const client = new PipedreamClient()
    const redirectUri = `${request.nextUrl.origin}/api/pipedream/callback`
    
    const authUrl = await client.getOAuthUrl(redirectUri)
    
    return NextResponse.json({ authUrl })
  } catch (error) {
    console.error("[Pipedream Auth] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to initiate OAuth" },
      { status: 500 }
    )
  }
}
