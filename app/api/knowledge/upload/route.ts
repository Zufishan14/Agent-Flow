import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File
    const folderId = formData.get('folderId') as string

    if (!file) {
      return NextResponse.json({ error: "File is required" }, { status: 400 })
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

    // Upload file to Supabase Storage
    const fileExt = file.name.split('.').pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
    const filePath = `knowledge/${workspaceId}/${fileName}`

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('knowledge-files')
      .upload(filePath, file, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('Storage upload error:', uploadError)
      return NextResponse.json({ error: "Failed to upload file" }, { status: 500 })
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('knowledge-files')
      .getPublicUrl(filePath)

    // Save file metadata to database
    const { data: fileData, error: dbError } = await supabase
      .from('knowledge_files')
      .insert({
        folder_id: folderId || null,
        workspace_id: workspaceId,
        storage_path: filePath,
        filename: file.name,
        file_type: fileExt || 'unknown',
        file_size: file.size,
        mime_type: file.type,
        processed: false,
        created_by: user.id,
      })
      .select()
      .single()

    if (dbError) {
      console.error('Database error:', dbError)
      // Try to delete uploaded file
      await supabase.storage.from('knowledge-files').remove([filePath])
      return NextResponse.json({ error: "Failed to save file metadata" }, { status: 500 })
    }

    return NextResponse.json({
      file: {
        ...fileData,
        url: publicUrl,
      },
    }, { status: 201 })
  } catch (error) {
    console.error('File upload error:', error)
    return NextResponse.json({ error: "Failed to upload file" }, { status: 500 })
  }
}

