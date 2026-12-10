// Chat storage utilities for managing chat history with Supabase
import { createClient } from '@/lib/supabase/client'

// Helper function to generate UUID v4
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  toolsUsed?: Array<{
    name: string
    action: string
    status: "loading" | "complete"
  }>
  sources?: Array<{
    domain: string
    title: string
    snippet: string
    url: string
  }>
  metadata?: Record<string, any>
}

export interface Chat {
  id: string
  title: string
  model: string
  createdAt: Date
  updatedAt: Date
  messages: ChatMessage[]
  shared?: boolean
  workspaceId?: string
  userId?: string
}

// Legacy localStorage support for migration
const CHATS_STORAGE_KEY = "agentflow_chats"

/**
 * Get all chats from Supabase
 */
export async function getAllChats(): Promise<Chat[]> {
  if (typeof window === "undefined") return []

  try {
    const supabase = createClient()
    
    // Get current user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    // Fetch chats from Supabase
    const { data: chatsData, error } = await supabase
      .from('chats')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })

    if (error) {
      console.error('Error fetching chats:', error)
      // Fallback to localStorage if Supabase fails
      return getLegacyChats()
    }

    // Fetch messages for each chat
    const chatsWithMessages = await Promise.all(
      (chatsData || []).map(async (chat) => {
        const { data: messagesData } = await supabase
          .from('messages')
          .select('*')
          .eq('chat_id', chat.id)
          .order('created_at', { ascending: true })

        return {
          id: chat.id,
          title: chat.title,
          model: chat.model || 'claude-sonnet-4',
          createdAt: new Date(chat.created_at),
          updatedAt: new Date(chat.updated_at),
          shared: chat.shared || false,
          workspaceId: chat.workspace_id,
          userId: chat.user_id,
          messages: (messagesData || []).map((msg: any) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            timestamp: new Date(msg.created_at),
            metadata: msg.metadata || {},
          })),
        }
      })
    )

    return chatsWithMessages
  } catch (error) {
    console.error("Error loading chats:", error)
    return getLegacyChats()
  }
}

/**
 * Get a single chat by ID
 */
export async function getChatById(id: string): Promise<Chat | null> {
  if (typeof window === "undefined") return null

  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    // Fetch chat
    const { data: chatData, error: chatError } = await supabase
      .from('chats')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle() // Use maybeSingle() instead of single() to avoid error when 0 rows

    if (chatError) {
      console.error('Error fetching chat:', chatError)
      return getLegacyChatById(id)
    }
    
    if (!chatData) {
      // Chat doesn't exist, try localStorage
      return getLegacyChatById(id)
    }

    // Fetch messages
    const { data: messagesData } = await supabase
      .from('messages')
      .select('*')
      .eq('chat_id', id)
      .order('created_at', { ascending: true })

    return {
      id: chatData.id,
      title: chatData.title,
      model: chatData.model || 'claude-sonnet-4',
      createdAt: new Date(chatData.created_at),
      updatedAt: new Date(chatData.updated_at),
      shared: chatData.shared || false,
      workspaceId: chatData.workspace_id,
      userId: chatData.user_id,
      messages: (messagesData || []).map((msg: any) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.created_at),
        metadata: msg.metadata || {},
      })),
    }
  } catch (error) {
    console.error("Error loading chat:", error)
    return getLegacyChatById(id)
  }
}

/**
 * Save a chat to Supabase (create or update)
 * Optimized to reduce database calls
 */
export async function saveChat(chat: Chat): Promise<void> {
  if (typeof window === "undefined") return

  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      // Fallback to localStorage if not authenticated
      saveLegacyChat(chat)
      return
    }

    // Use cached workspace ID to avoid query on every save
    let workspaceId = chat.workspaceId
    if (!workspaceId) {
      const { data: workspaces, error: workspaceError } = await supabase
        .from('workspaces')
        .select('id')
        .eq('owner_id', user.id)
        .limit(1)
      
      if (workspaceError) {
        console.error('Error fetching workspace:', workspaceError)
      }
      
      workspaceId = workspaces?.[0]?.id
      
      // If no workspace exists, create a default one
      if (!workspaceId) {
        const { data: newWorkspace, error: createError } = await supabase
          .from('workspaces')
          .insert({
            owner_id: user.id,
            name: 'Default Workspace',
            slug: `workspace-${Date.now()}`,
            description: 'Your default workspace',
          })
          .select('id')
          .single()
        
        if (createError) {
          console.error('Error creating workspace:', createError)
          saveLegacyChat(chat)
          return
        }
        
        workspaceId = newWorkspace?.id
      }
    }

    // Upsert chat
    const { error: chatError } = await supabase
      .from('chats')
      .upsert({
        id: chat.id,
        user_id: user.id,
        workspace_id: workspaceId,
        title: chat.title,
        model: chat.model,
        shared: chat.shared || false,
        metadata: {},
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'id'
      })

    if (chatError) {
      console.error('Error saving chat:', chatError)
      saveLegacyChat(chat)
      return
    }

    // Only update messages if there are new ones to avoid unnecessary deletes/inserts
    if (chat.messages.length > 0) {
      // Delete existing messages and insert new ones
      // Note: This is a batch operation, consider optimizing further by
      // tracking which messages are new and only inserting those
      await supabase
        .from('messages')
        .delete()
        .eq('chat_id', chat.id)

      const messagesToInsert = chat.messages.map((msg) => ({
        chat_id: chat.id,
        role: msg.role,
        content: msg.content,
        metadata: msg.metadata || {},
        created_at: msg.timestamp.toISOString(),
      }))

      const { error: messagesError } = await supabase
        .from('messages')
        .insert(messagesToInsert)

      if (messagesError) {
        console.error('Error saving messages:', messagesError)
      }
    }
  } catch (error) {
    console.error("Error saving chat:", error)
    saveLegacyChat(chat)
  }
}

/**
 * Delete a chat from Supabase
 */
export async function deleteChat(id: string): Promise<void> {
  if (typeof window === "undefined") return

  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      deleteLegacyChat(id)
      return
    }

    // Delete messages first (foreign key constraint)
    await supabase
      .from('messages')
      .delete()
      .eq('chat_id', id)

    // Delete chat
    const { error } = await supabase
      .from('chats')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) {
      console.error('Error deleting chat:', error)
      deleteLegacyChat(id)
    }
  } catch (error) {
    console.error("Error deleting chat:", error)
    deleteLegacyChat(id)
  }
}

/**
 * Add a message to an existing chat
 */
export async function addMessageToChat(chatId: string, message: ChatMessage): Promise<void> {
  if (typeof window === "undefined") return

  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase
      .from('messages')
      .insert({
        id: message.id,
        chat_id: chatId,
        role: message.role,
        content: message.content,
        metadata: message.metadata || {},
        created_at: message.timestamp.toISOString(),
      })

    if (error) {
      console.error('Error adding message:', error)
    } else {
      // Update chat's updated_at timestamp
      await supabase
        .from('chats')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', chatId)
    }
  } catch (error) {
    console.error("Error adding message:", error)
  }
}

/**
 * Generate a title from the first user message
 */
export function generateChatTitle(firstMessage: string): string {
  // Take first 50 characters and clean up
  const title = firstMessage.slice(0, 50).trim()
  return title.length < firstMessage.length ? `${title}...` : title
}

/**
 * Format relative time
 */
export function formatRelativeTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return "Just now"
  if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`

  return date.toLocaleDateString()
}

// ============================================
// Legacy localStorage functions (fallback)
// ============================================

function getLegacyChats(): Chat[] {
  try {
    const stored = localStorage.getItem(CHATS_STORAGE_KEY)
    if (!stored) return []

    const chats = JSON.parse(stored)
    return chats.map((chat: any) => ({
      ...chat,
      createdAt: new Date(chat.createdAt),
      updatedAt: new Date(chat.updatedAt),
      messages: chat.messages.map((msg: any) => ({
        ...msg,
        timestamp: new Date(msg.timestamp),
      })),
    }))
  } catch (error) {
    console.error("Error loading legacy chats:", error)
    return []
  }
}

function getLegacyChatById(id: string): Chat | null {
  const chats = getLegacyChats()
  return chats.find((chat) => chat.id === id) || null
}

function saveLegacyChat(chat: Chat): void {
  try {
    const chats = getLegacyChats()
    const existingIndex = chats.findIndex((c) => c.id === chat.id)

    if (existingIndex >= 0) {
      chats[existingIndex] = chat
    } else {
      chats.unshift(chat)
    }

    localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(chats))
  } catch (error) {
    console.error("Error saving legacy chat:", error)
  }
}

function deleteLegacyChat(id: string): void {
  try {
    const chats = getLegacyChats()
    const filtered = chats.filter((chat) => chat.id !== id)
    localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(filtered))
  } catch (error) {
    console.error("Error deleting legacy chat:", error)
  }
}

// Alias for React Query hooks
export const getChat = getChatById
