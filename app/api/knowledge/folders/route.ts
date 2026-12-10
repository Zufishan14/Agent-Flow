import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get user's workspaces
    const { data: workspaces } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', user.id)

    const workspaceIds = workspaces?.map(w => w.workspace_id) || []

    const { data: folders, error } = await supabase
      .from('knowledge_folders')
      .select('*')
      .in('workspace_id', workspaceIds.length > 0 ? workspaceIds : ['00000000-0000-0000-0000-000000000000'])
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching knowledge folders:', error)
      return NextResponse.json({ error: "Failed to fetch folders" }, { status: 500 })
    }

    return NextResponse.json({ folders: folders || [] })
  } catch (error) {
    console.error('Knowledge folder fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch folders" }, { status: 500 })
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
    const { name, description, parent_id } = body

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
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

    const { data: folderData, error } = await supabase
      .from('knowledge_folders')
      .insert({
        workspace_id: workspaceId,
        parent_id: parent_id || null,
        name,
        description: description || null,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating knowledge folder:', error)
      return NextResponse.json({ error: "Failed to create folder" }, { status: 500 })
    }

    return NextResponse.json({ folder: folderData }, { status: 201 })
  } catch (error) {
    console.error('Knowledge folder creation error:', error)
    return NextResponse.json({ error: "Failed to create folder" }, { status: 500 })
  }
}

