import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ChatInterfaceV2 } from '@/components/dashboard/chat-interface-v2'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'

interface PageProps {
  params: Promise<{ chatId: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

async function getChat(chatId: string) {
  const supabase = await createClient()
  
  const { data: chat, error } = await supabase
    .from('chats')
    .select(`
      *,
      messages (
        id,
        role,
        content,
        created_at
      )
    `)
    .eq('id', chatId)
    .single()

  if (error || !chat) {
    return null
  }

  return chat
}

export default async function ChatPage({ params, searchParams }: PageProps) {
  const { chatId } = await params
  const search = await searchParams
  
  // Redirect to add chatId as search param if not present
  if (!search.chat) {
    redirect(`/dashboard/chat/${chatId}?chat=${chatId}`)
  }
  
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/signin')
  }

  const chat = await getChat(chatId)

  if (!chat) {
    redirect('/dashboard/assistants')
  }

  // Ensure user owns this chat
  if (chat.user_id !== user.id) {
    redirect('/dashboard/assistants')
  }

  const agentName = chat.metadata?.agentName || 'Assistant'
  
  return (
    <DashboardLayout pageTitle={`Chat with ${agentName}`}>
      <div className="h-full">
        <Suspense fallback={<div>Loading chat...</div>}>
          <ChatInterfaceV2 />
        </Suspense>
      </div>
    </DashboardLayout>
  )
}
