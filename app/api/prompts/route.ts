import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const folderId = searchParams.get("folderId")

    // Get user's workspace(s)
    const { data: workspaces } = await supabase
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', user.id)

    const workspaceIds = workspaces?.map(w => w.workspace_id) || []

    // Build query - get built-in prompts OR prompts in user's workspaces
    let query = supabase
      .from('prompts')
      .select('*')

    // Filter: built-in/public prompts OR prompts in user's workspaces
    if (workspaceIds.length > 0) {
      query = query.or(`is_built_in.eq.true,is_public.eq.true,workspace_id.in.(${workspaceIds.join(',')})`)
    } else {
      // If no workspace, just show built-in and public
      query = query.or('is_built_in.eq.true,is_public.eq.true')
    }

    if (folderId) {
      query = query.eq('folder_id', folderId)
    }

    const { data: promptsData, error } = await query.order('updated_at', { ascending: false })

    if (error) {
      console.error('Error fetching prompts:', error)
      return NextResponse.json({ error: "Failed to fetch prompts" }, { status: 500 })
    }

    // Format prompts
    const prompts = (promptsData || []).map((p: any) => ({
      id: p.id,
      title: p.title,
      content: p.content,
      description: p.description,
      visibility: p.is_public ? 'public' : 'only-you',
      folderId: p.folder_id,
      variables: p.variables || [],
      tags: p.tags || [],
      createdBy: {
        name: user.email?.split('@')[0] || 'User',
        avatar: undefined,
      },
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      usageCount: p.usage_count || 0,
      isBuiltIn: p.is_built_in || false,
    }))

    return NextResponse.json({ prompts })
  } catch (error) {
    console.error('Prompt fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch prompts" }, { status: 500 })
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
    const { title, content, description, visibility, folderId, variables, tags } = body

    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 })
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

    const { data: promptData, error } = await supabase
      .from('prompts')
      .insert({
        workspace_id: workspaceId,
        folder_id: folderId || null,
        title,
        content,
        description: description || null,
        variables: variables || [],
        tags: tags || [],
        is_public: visibility === 'public',
        is_built_in: false,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) {
      console.error('Error creating prompt:', error)
      return NextResponse.json({ error: "Failed to create prompt" }, { status: 500 })
    }

    const prompt = {
      id: promptData.id,
      title: promptData.title,
      content: promptData.content,
      description: promptData.description,
      visibility: promptData.is_public ? 'public' : 'only-you',
      folderId: promptData.folder_id,
      variables: promptData.variables || [],
      tags: promptData.tags || [],
      createdBy: {
        name: user.email?.split('@')[0] || 'User',
        avatar: undefined,
      },
      createdAt: promptData.created_at,
      updatedAt: promptData.updated_at,
      usageCount: promptData.usage_count || 0,
      isBuiltIn: promptData.is_built_in || false,
    }

    return NextResponse.json({ prompt }, { status: 201 })
  } catch (error) {
    console.error('Prompt creation error:', error)
    return NextResponse.json({ error: "Failed to create prompt" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { id, title, content, description, visibility, folderId, variables, tags } = body

    if (!id) {
      return NextResponse.json({ error: "Prompt ID is required" }, { status: 400 })
    }

    // Check if user owns the prompt
    const { data: existingPrompt } = await supabase
      .from('prompts')
      .select('created_by')
      .eq('id', id)
      .single()

    if (!existingPrompt) {
      return NextResponse.json({ error: "Prompt not found" }, { status: 404 })
    }

    if (existingPrompt.created_by !== user.id) {
      return NextResponse.json({ error: "Not authorized to update this prompt" }, { status: 403 })
    }

    const updateData: any = {
      updated_at: new Date().toISOString(),
    }

    if (title !== undefined) updateData.title = title
    if (content !== undefined) updateData.content = content
    if (description !== undefined) updateData.description = description
    if (visibility !== undefined) updateData.is_public = visibility === 'public'
    if (folderId !== undefined) updateData.folder_id = folderId || null
    if (variables !== undefined) updateData.variables = variables
    if (tags !== undefined) updateData.tags = tags

    const { data: promptData, error } = await supabase
      .from('prompts')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error updating prompt:', error)
      return NextResponse.json({ error: "Failed to update prompt" }, { status: 500 })
    }

    const prompt = {
      id: promptData.id,
      title: promptData.title,
      content: promptData.content,
      description: promptData.description,
      visibility: promptData.is_public ? 'public' : 'only-you',
      folderId: promptData.folder_id,
      variables: promptData.variables || [],
      tags: promptData.tags || [],
      createdBy: {
        name: user.email?.split('@')[0] || 'User',
        avatar: undefined,
      },
      createdAt: promptData.created_at,
      updatedAt: promptData.updated_at,
      usageCount: promptData.usage_count || 0,
      isBuiltIn: promptData.is_built_in || false,
    }

    return NextResponse.json({ prompt })
  } catch (error) {
    console.error('Prompt update error:', error)
    return NextResponse.json({ error: "Failed to update prompt" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "Prompt ID is required" }, { status: 400 })
    }

    // Check if user owns the prompt
    const { data: existingPrompt } = await supabase
      .from('prompts')
      .select('created_by, is_built_in')
      .eq('id', id)
      .single()

    if (!existingPrompt) {
      return NextResponse.json({ error: "Prompt not found" }, { status: 404 })
    }

    if (existingPrompt.is_built_in) {
      return NextResponse.json({ error: "Cannot delete built-in prompts" }, { status: 403 })
    }

    if (existingPrompt.created_by !== user.id) {
      return NextResponse.json({ error: "Not authorized to delete this prompt" }, { status: 403 })
    }

    const { error } = await supabase
      .from('prompts')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error deleting prompt:', error)
      return NextResponse.json({ error: "Failed to delete prompt" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Prompt delete error:', error)
    return NextResponse.json({ error: "Failed to delete prompt" }, { status: 500 })
  }
}
