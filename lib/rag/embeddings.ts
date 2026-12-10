/**
 * RAG (Retrieval-Augmented Generation) utilities
 * Handles vector embeddings and semantic search for knowledge files
 */

import { createClient } from '@/lib/supabase/server'

export interface DocumentChunk {
  id: string
  file_id: string
  chunk_index: number
  content: string
  embedding?: number[]
  metadata: Record<string, any>
}

/**
 * Generate embeddings for text using OpenAI or Portkey
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    // Use OpenAI API directly for embeddings
    const apiKey = process.env.OPENAI_API_KEY

    if (!apiKey) {
      console.warn('[RAG] OpenAI API key not configured, skipping embeddings')
      return []
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: text,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[RAG] OpenAI embedding error ${response.status}:`, errorText)
      return []
    }

    const data = await response.json()
    return data.data[0].embedding
  } catch (error) {
    console.error('[RAG] Error generating embedding:', error)
    // Return empty embedding instead of throwing to avoid blocking chat
    return []
  }
}

/**
 * Chunk text into smaller pieces for embedding
 */
export function chunkText(text: string, chunkSize: number = 1000, overlap: number = 200): string[] {
  const chunks: string[] = []
  let start = 0

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length)
    const chunk = text.slice(start, end)
    chunks.push(chunk)
    start = end - overlap
  }

  return chunks
}

/**
 * Process and embed a document file
 */
export async function processDocument(fileId: string, content: string): Promise<void> {
  const supabase = await createClient()

  // Delete existing chunks
  await supabase
    .from('document_chunks')
    .delete()
    .eq('file_id', fileId)

  // Chunk the content
  const chunks = chunkText(content)

  // Generate embeddings and store chunks
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]
    
    try {
      const embedding = await generateEmbedding(chunk)

      // Format embedding as vector type for pgvector
      // Supabase automatically handles the vector conversion
      const { error } = await supabase
        .from('document_chunks')
        .insert({
          file_id: fileId,
          chunk_index: i,
          content: chunk,
          embedding: `[${embedding.join(',')}]` as any, // Cast to any for pgvector
          metadata: {
            chunk_size: chunk.length,
            total_chunks: chunks.length,
          },
        })

      if (error) {
        console.error(`Error storing chunk ${i}:`, error)
      }
    } catch (error) {
      console.error(`Error processing chunk ${i}:`, error)
    }
  }

  // Mark file as processed
  await supabase
    .from('knowledge_files')
    .update({ processed: true })
    .eq('id', fileId)
}

/**
 * Semantic search across knowledge base
 */
export async function semanticSearch(
  query: string,
  workspaceId: string,
  limit: number = 5
): Promise<DocumentChunk[]> {
  const supabase = await createClient()

  // Generate query embedding
  const queryEmbedding = await generateEmbedding(query)

  // Find files in workspace
  const { data: files } = await supabase
    .from('knowledge_files')
    .select('id')
    .eq('workspace_id', workspaceId)

  const fileIds = files?.map(f => f.id) || []

  if (fileIds.length === 0) {
    return []
  }

  // Vector similarity search using pgvector
  // Note: This requires the embedding column to be properly formatted
  const { data: chunks, error } = await supabase.rpc('match_document_chunks', {
    query_embedding: queryEmbedding,
    match_threshold: 0.7,
    match_count: limit,
    file_ids: fileIds,
  })

  if (error) {
    console.error('Vector search error:', error)
    // Fallback to text search
    return await fallbackTextSearch(query, fileIds, limit)
  }

  return (chunks || []).map((chunk: any) => ({
    id: chunk.id,
    file_id: chunk.file_id,
    chunk_index: chunk.chunk_index,
    content: chunk.content,
    embedding: chunk.embedding,
    metadata: chunk.metadata || {},
  }))
}

/**
 * Fallback text search if vector search fails
 */
async function fallbackTextSearch(
  query: string,
  fileIds: string[],
  limit: number
): Promise<DocumentChunk[]> {
  const supabase = await createClient()

  const { data: chunks } = await supabase
    .from('document_chunks')
    .select('*')
    .in('file_id', fileIds)
    .ilike('content', `%${query}%`)
    .limit(limit)

  return (chunks || []).map((chunk: any) => ({
    id: chunk.id,
    file_id: chunk.file_id,
    chunk_index: chunk.chunk_index,
    content: chunk.content,
    metadata: chunk.metadata || {},
  }))
}

/**
 * Get relevant context for RAG
 */
export async function getRAGContext(
  query: string,
  workspaceId: string,
  maxChunks: number = 5
): Promise<string> {
  const chunks = await semanticSearch(query, workspaceId, maxChunks)

  if (chunks.length === 0) {
    return ''
  }

  // Combine chunks into context
  return chunks
    .map((chunk, index) => `[Document ${index + 1}]\n${chunk.content}`)
    .join('\n\n')
}

