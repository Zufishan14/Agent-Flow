import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 60

// Get workflow executions
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const workflow_id = searchParams.get("workflow_id")
    const status = searchParams.get("status")
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = parseInt(searchParams.get("offset") || "0")

    // Build query
    let query = supabase
      .from("workflow_executions")
      .select(`
        *,
        workflows!inner(
          id,
          name,
          user_id
        )
      `)
      .eq("workflows.user_id", user.id)
      .order("started_at", { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply filters
    if (workflow_id) {
      query = query.eq("workflow_id", workflow_id)
    }

    if (status) {
      query = query.eq("status", status)
    }

    const { data: executions, error, count } = await query

    if (error) {
      console.error("[Executions] Error fetching:", error)
      return NextResponse.json(
        { error: "Failed to fetch executions" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      executions: executions || [],
      total: count,
      limit,
      offset
    })
  } catch (error) {
    console.error("[Executions] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch executions" },
      { status: 500 }
    )
  }
}
