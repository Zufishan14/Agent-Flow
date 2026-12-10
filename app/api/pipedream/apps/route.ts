import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"
import { cookies } from "next/headers"

export const maxDuration = 60

// Get all Pipedream apps
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("pipedream_access_token")?.value
    
    if (!token) {
      return NextResponse.json(
        { error: "Not authenticated with Pipedream" },
        { status: 401 }
      )
    }

    const client = new PipedreamClient()
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "100")
    
    const result = await client.getAllApps(token, page, limit)
    
    return NextResponse.json(result)
  } catch (error) {
    console.error("[Pipedream Apps] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch apps" },
      { status: 500 }
    )
  }
}
