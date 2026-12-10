/**
 * Supabase Realtime subscriptions for live updates
 */

import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

export interface RealtimeCallbacks {
  onChatUpdate?: (payload: any) => void
  onMessageNew?: (payload: any) => void
  onAgentUpdate?: (payload: any) => void
  onWorkflowExecution?: (payload: any) => void
}

/**
 * Subscribe to chat updates
 */
export function subscribeToChat(
  chatId: string,
  callbacks: {
    onUpdate?: (payload: any) => void
    onMessageInsert?: (payload: any) => void
  }
): RealtimeChannel {
  const supabase = createClient()

  const channel = supabase
    .channel(`chat:${chatId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'chats',
        filter: `id=eq.${chatId}`,
      },
      (payload) => {
        callbacks.onUpdate?.(payload)
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `chat_id=eq.${chatId}`,
      },
      (payload) => {
        callbacks.onMessageInsert?.(payload)
      }
    )
    .subscribe()

  return channel
}

/**
 * Subscribe to user's chats
 */
export function subscribeToUserChats(
  userId: string,
  callback: (payload: any) => void
): RealtimeChannel {
  const supabase = createClient()

  const channel = supabase
    .channel(`user-chats:${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'chats',
        filter: `user_id=eq.${userId}`,
      },
      callback
    )
    .subscribe()

  return channel
}

/**
 * Subscribe to agent executions
 */
export function subscribeToAgentExecutions(
  agentId: string,
  callback: (payload: any) => void
): RealtimeChannel {
  const supabase = createClient()

  const channel = supabase
    .channel(`agent-executions:${agentId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'agent_executions',
        filter: `agent_id=eq.${agentId}`,
      },
      callback
    )
    .subscribe()

  return channel
}

/**
 * Subscribe to workflow executions
 */
export function subscribeToWorkflowExecutions(
  workflowId: string,
  callback: (payload: any) => void
): RealtimeChannel {
  const supabase = createClient()

  const channel = supabase
    .channel(`workflow-executions:${workflowId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'workflow_executions',
        filter: `workflow_id=eq.${workflowId}`,
      },
      callback
    )
    .subscribe()

  return channel
}

/**
 * Unsubscribe from a channel
 */
export function unsubscribe(channel: RealtimeChannel): void {
  const supabase = createClient()
  supabase.removeChannel(channel)
}

