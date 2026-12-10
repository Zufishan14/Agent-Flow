import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"
import { cookies } from "next/headers"

export const maxDuration = 60

// Get all workflows
export async function GET() {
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
    const workflows = await client.getWorkflows(token)
    
    return NextResponse.json({ workflows })
  } catch (error) {
    console.error("[Pipedream Workflows] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch workflows" },
      { status: 500 }
    )
  }
}

// Create a new workflow
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("pipedream_access_token")?.value
    
    if (!token) {
      return NextResponse.json(
        { error: "Not authenticated with Pipedream" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { name, description, steps } = body

    if (!name || !steps) {
      return NextResponse.json(
        { error: "Name and steps are required" },
        { status: 400 }
      )
    }

    const client = new PipedreamClient()
    const workflow = await client.createWorkflow(token, {
      name,
      description,
      steps,
    })
    
    return NextResponse.json({ workflow })
  } catch (error) {
    console.error("[Pipedream Workflows] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create workflow" },
      { status: 500 }
    )
  }
}
