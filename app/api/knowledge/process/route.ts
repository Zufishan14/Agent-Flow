import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { processDocument } from "@/lib/rag/embeddings"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { fileId } = body

    if (!fileId) {
      return NextResponse.json({ error: "File ID is required" }, { status: 400 })
    }

    // Get file from database
    const { data: file, error: fileError } = await supabase
      .from('knowledge_files')
      .select('*')
      .eq('id', fileId)
      .single()

    if (fileError || !file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    // Download file content from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('knowledge-files')
      .download(file.storage_path)

    if (downloadError || !fileData) {
      return NextResponse.json({ error: "Failed to download file" }, { status: 500 })
    }

    // Extract text content (simplified - in production, use proper parsers)
    let content = ''
    if (file.mime_type?.includes('text')) {
      content = await fileData.text()
    } else {
      // For binary files, you'd need proper parsers (pdf-parse, mammoth, etc.)
      content = `[File: ${file.filename} - Binary content not extracted]`
    }

    // Process document (chunk and embed)
    await processDocument(fileId, content)

    // Update file as processed
    await supabase
      .from('knowledge_files')
      .update({ processed: true })
      .eq('id', fileId)

    return NextResponse.json({ success: true, processed: true })
  } catch (error) {
    console.error('File processing error:', error)
    return NextResponse.json({ error: "Failed to process file" }, { status: 500 })
  }
}

