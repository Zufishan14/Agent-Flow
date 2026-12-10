import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get workspaces user belongs to
    const { data: memberships } = await supabase
      .from('workspace_members')
      .select('workspace_id, role')
      .eq('user_id', user.id)

    const workspaceIds = memberships?.map(m => m.workspace_id) || []

    if (workspaceIds.length === 0) {
      return NextResponse.json({ workspaces: [] })
    }

    const { data: workspaces, error } = await supabase
      .from('workspaces')
      .select(`
        *,
        workspace_members!inner(user_id, role)
      `)
      .in('id', workspaceIds)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching workspaces:', error)
      return NextResponse.json({ error: "Failed to fetch workspaces" }, { status: 500 })
    }

    return NextResponse.json({ workspaces: workspaces || [] })
  } catch (error) {
    console.error('Workspace fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch workspaces" }, { status: 500 })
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
    const { name, description, slug } = body

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const workspaceSlug = slug || `workspace-${Date.now()}`

    const { data: workspaceData, error } = await supabase
      .from('workspaces')
      .insert({
        name,
        slug: workspaceSlug,
        description: description || null,
        owner_id: user.id,
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating workspace:', error)
      return NextResponse.json({ error: "Failed to create workspace" }, { status: 500 })
    }

    // Add owner as member
    await supabase
      .from('workspace_members')
      .insert({
        workspace_id: workspaceData.id,
        user_id: user.id,
        role: 'owner',
      })

    return NextResponse.json({ workspace: workspaceData }, { status: 201 })
  } catch (error) {
    console.error('Workspace creation error:', error)
    return NextResponse.json({ error: "Failed to create workspace" }, { status: 500 })
  }
}

