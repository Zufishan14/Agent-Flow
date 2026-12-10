import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"
import { cookies } from "next/headers"

export const maxDuration = 60

// Get actions for a specific app
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const cookieStore = await cookies()
    const token = cookieStore.get("pipedream_access_token")?.value
    
    if (!token) {
      return NextResponse.json(
        { error: "Not authenticated with Pipedream" },
        { status: 401 }
      )
    }

    const client = new PipedreamClient()
    const actions = await client.getAppActions(token, slug)
    
    return NextResponse.json({ actions })
  } catch (error) {
    console.error("[Pipedream Actions] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch actions" },
      { status: 500 }
    )
  }
}
