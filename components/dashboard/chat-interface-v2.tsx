"use client"

/**
 * ROOT FIX: Chat interface using React Query
 * This is the proper implementation with:
 * - React Query for data fetching
 * - Optimistic updates
 * - Automatic cache invalidation
 * - Proper error handling
 * - Skeleton loading states
 */

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { ChatMessageSkeleton } from "./skeletons"
import { useUserProfile, useChat, useSendMessage } from "@/lib/hooks/use-api"
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: Date
  metadata?: {
    toolCalls?: Array<{
      name: string
      input: any
      output?: string
    }>
    agentId?: string
    executionTime?: number
  }
}

export function ChatInterfaceV2() {
  const searchParams = useSearchParams()
  const chatId = searchParams?.get("chat")

  const [input, setInput] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Use React Query hooks - PROPER WAY
  const { data: profile, isLoading: profileLoading } = useUserProfile()
  const { data: chat, isLoading: chatLoading } = useChat(chatId)
  const sendMessage = useSendMessage(chatId || '')

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chat?.messages])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isStreaming || !chatId) return

    const userMessage = input.trim()
    setInput("")
    setIsStreaming(true)

    try {
      await sendMessage.mutateAsync({ content: userMessage })
    } catch (error) {
      console.error("Failed to send message:", error)
    } finally {
      setIsStreaming(false)
    }
  }

  // Loading state
  if (chatLoading && !chat) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-4xl space-y-6">
            <ChatMessageSkeleton />
            <ChatMessageSkeleton />
            <ChatMessageSkeleton />
          </div>
        </div>
      </div>
    )
  }

  const messages: Message[] = chat?.messages || []

  return (
    <div className="flex h-full flex-col font-sans">
      {/* Empty state */}
      {messages.length === 0 && (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="mb-6 flex justify-center">
              <Logo size="lg" showText />
            </div>
            <p className="mt-4 text-muted-foreground">Ask anything and get started</p>
          </div>
        </div>
      )}

      {/* Messages */}
      {messages.length > 0 && (
        <div className="flex-1 overflow-y-auto px-4 py-6 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
          <div className="mx-auto max-w-4xl space-y-6">
            {messages.map((message) => (
              <div key={message.id}>
                <div
                  className={cn(
                    "flex gap-3 items-start group",
                    message.role === "user" ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  {/* Avatar */}
                  <div className="flex-shrink-0">
                    {message.role === "user" ? (
                      <Avatar className="h-8 w-8 ring-2 ring-background shadow-sm">
                        <AvatarImage src={profile?.avatar_url} alt={profile?.full_name || profile?.email || "User"} />
                        <AvatarFallback className="avatar-gradient text-white text-xs font-semibold">
                          {(profile?.full_name || profile?.email || "U").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900 dark:to-blue-900 flex items-center justify-center border border-border/50 shadow-sm">
                        <svg className="h-4 w-4 text-purple-700 dark:text-purple-300" viewBox="0 0 32 32" fill="none">
                          <path d="M16 8L22 14L16 20L10 14L16 8Z" fill="currentColor" opacity="0.95" />
                          <circle cx="16" cy="22" r="2" fill="currentColor" opacity="0.95" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Message content */}
                  <div
                    className={cn(
                      "flex-1 min-w-0 max-w-[85%]",
                      message.role === "user" ? "flex flex-col items-end" : "flex flex-col items-start"
                    )}
                  >
                    {message.role === "user" ? (
                      <div className="message-user text-[15px] leading-relaxed">
                        {message.content}
                      </div>
                    ) : (
                      <div className="w-full space-y-3">
                        {/* Show tool calls if present */}
                        {message.metadata?.toolCalls && message.metadata.toolCalls.length > 0 && (
                          <div className="space-y-2">
                            {message.metadata.toolCalls.map((toolCall, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/30 p-3"
                              >
                                <div className="flex items-center gap-2 mb-2">
                                  <div className="h-5 w-5 rounded-full bg-purple-600 dark:bg-purple-400 flex items-center justify-center">
                                    <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                                    </svg>
                                  </div>
                                  <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                                    Using tool: {toolCall.name}
                                  </span>
                                </div>
                                {toolCall.input && (
                                  <div className="text-xs text-purple-700 dark:text-purple-300 mb-1">
                                    <span className="font-medium">Input:</span> {JSON.stringify(toolCall.input)}
                                  </div>
                                )}
                                {toolCall.output && (
                                  <div className="text-xs text-purple-600 dark:text-purple-400">
                                    <span className="font-medium">Result:</span> {toolCall.output.substring(0, 100)}...
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Agent badge */}
                        {message.metadata?.agentId && (
                          <div className="flex items-center gap-2 mb-2">
                            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-gradient-to-r from-purple-100 to-blue-100 dark:from-purple-900/40 dark:to-blue-900/40 border border-purple-200 dark:border-purple-800">
                              <svg className="h-3 w-3 text-purple-600 dark:text-purple-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="3" />
                                <path d="M12 1v6m0 6v6M5.6 5.6l4.2 4.2m4.2 4.2l4.2 4.2M1 12h6m6 0h6M5.6 18.4l4.2-4.2m4.2-4.2l4.2-4.2" />
                              </svg>
                              <span className="text-xs font-medium text-purple-700 dark:text-purple-300">Agent Response</span>
                              {message.metadata.executionTime && (
                                <span className="text-xs text-purple-600 dark:text-purple-400">
                                  • {(message.metadata.executionTime / 1000).toFixed(1)}s
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Message content with markdown */}
                        {!message.content.trim() && isStreaming ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 mb-3">
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-1" />
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-2" />
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-3" />
                              <span className="text-xs text-muted-foreground ml-2">Agent is thinking...</span>
                            </div>
                            <ChatMessageSkeleton />
                          </div>
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:text-foreground prose-p:text-foreground/90 prose-p:leading-relaxed prose-pre:bg-muted/80 prose-pre:border prose-pre:border-border prose-code:text-foreground prose-strong:text-foreground prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-li:text-foreground/90 prose-ol:list-decimal prose-ul:list-disc">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>
      )}

      {/* Input form */}
      <div className="border-t border-border bg-background/95 backdrop-blur-sm px-3 py-3 shadow-lg">
        <div className="mx-auto max-w-4xl">
          <form onSubmit={handleSubmit}>
            <div className="relative rounded-xl border border-border/80 bg-background shadow-sm hover:shadow-md transition-shadow">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                disabled={isStreaming}
                className="w-full rounded-xl border-0 bg-transparent pl-4 pr-12 py-3 text-[15px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0 disabled:opacity-50"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isStreaming || !input.trim()}
                  className={cn(
                    "h-8 w-8 rounded-full p-0 transition-all flex items-center justify-center",
                    input.trim()
                      ? "bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/30"
                      : "bg-muted/50 text-muted-foreground/60"
                  )}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
