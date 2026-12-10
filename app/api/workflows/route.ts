import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getPipedreamClient } from "@/lib/pipedream/client"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: workflows, error } = await supabase
      .from('workflows')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching workflows:', error)
      return NextResponse.json({ error: "Failed to fetch workflows" }, { status: 500 })
    }

    return NextResponse.json({ workflows: workflows || [] })
  } catch (error) {
    console.error('Workflow fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch workflows" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { name, description, pipedream_workflow_id, trigger_type, app_integrations, config, enabled } = body

    if (!name || !pipedream_workflow_id || !trigger_type) {
      return NextResponse.json({ error: "Name, workflow ID, and trigger type are required" }, { status: 400 })
    }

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

    const { data: workflowData, error } = await supabase
      .from('workflows')
      .insert({
        user_id: user.id,
        workspace_id: workspaceId,
        name,
        description: description || null,
        pipedream_workflow_id,
        trigger_type,
        app_integrations: app_integrations || [],
        config: config || {},
        enabled: enabled !== false,
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating workflow:', error)
      return NextResponse.json({ error: "Failed to create workflow" }, { status: 500 })
    }

    return NextResponse.json({ workflow: workflowData }, { status: 201 })
  } catch (error) {
    console.error('Workflow creation error:', error)
    return NextResponse.json({ error: "Failed to create workflow" }, { status: 500 })
  }
}

