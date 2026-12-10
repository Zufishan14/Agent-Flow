"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { ImageModelSelector } from "./image-model-selector"
import { FileTypeIcon } from "./file-type-icon"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useSearchParams } from "next/navigation"
import { saveChat, getChatById, generateChatTitle, type Chat, addMessageToChat } from "@/lib/chat-storage"
import { PromptSelector } from "./prompt-selector"
import { MentionMenu } from "./mention-menu"
import { subscribeToChat } from "@/lib/realtime/subscriptions"
import { createClient } from "@/lib/supabase/client"
import type { RealtimeChannel } from "@supabase/supabase-js"
import { ChatMessageSkeleton } from "./skeletons"
import { cache, CACHE_TTL } from "@/lib/cache"
import { useSaveChat } from "@/hooks/use-chat-queries"
import { AppsCommandDialog } from "@/components/chat/apps-command-dialog"

// Helper function to generate UUID v4 for chat and message IDs
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

interface Source {
  domain: string
  title: string
  snippet: string
  url: string
  favicon?: string
}

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  createdAt: Date
}

interface AttachedFile {
  name: string
  size: string
  type: string
  content?: string
  uploading?: boolean
}

function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split("\n")
  const elements: React.ReactNode[] = []
  let key = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Headers
    if (line.startsWith("### ")) {
      elements.push(
        <h3 key={key++} className="text-base font-semibold text-foreground mt-4 mb-2">
          {line.substring(4)}
        </h3>,
      )
    } else if (line.startsWith("## ")) {
      elements.push(
        <h2 key={key++} className="text-lg font-bold text-foreground mt-5 mb-3">
          {line.substring(3)}
        </h2>,
      )
    } else if (line.startsWith("# ")) {
      elements.push(
        <h1 key={key++} className="text-xl font-bold text-foreground mt-5 mb-3">
          {line.substring(2)}
        </h1>,
      )
    }
    // Lists
    else if (line.match(/^\d+\.\s/)) {
      const items: string[] = [line]
      while (i + 1 < lines.length && lines[i + 1].match(/^\d+\.\s/)) {
        items.push(lines[++i])
      }
      elements.push(
        <ol key={key++} className="list-decimal pl-5 mb-3 space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="text-foreground/90 leading-relaxed">
              {formatInlineMarkdown(item.replace(/^\d+\.\s/, ""))}
            </li>
          ))}
        </ol>,
      )
    } else if (line.match(/^[-*]\s/)) {
      const items: string[] = [line]
      while (i + 1 < lines.length && lines[i + 1].match(/^[-*]\s/)) {
        items.push(lines[++i])
      }
      elements.push(
        <ul key={key++} className="pl-5 mb-3 space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="text-foreground/90 flex gap-2 leading-relaxed">
              <span className="text-blue-600 dark:text-blue-400 select-none font-bold">•</span>
              <span className="flex-1">{formatInlineMarkdown(item.replace(/^[-*]\s/, ""))}</span>
            </li>
          ))}
        </ul>,
      )
    }
    // Code blocks
    else if (line.startsWith("```")) {
      const codeLines: string[] = []
      const language = line.substring(3).trim()
      i++
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i])
        i++
      }
      elements.push(
        <pre key={key++} className="bg-muted/80 dark:bg-muted/30 border border-border/50 p-4 rounded-xl overflow-x-auto mb-4 shadow-sm">
          {language && <div className="text-xs text-muted-foreground mb-2 font-medium">{language}</div>}
          <code className="text-sm font-mono text-foreground">{codeLines.join("\n")}</code>
        </pre>,
      )
    }
    // Horizontal rule
    else if (line.match(/^---+$/)) {
      elements.push(<hr key={key++} className="my-4 border-border/50" />)
    }
    // Empty line
    else if (line.trim() === "") {
      elements.push(<div key={key++} className="h-1" />)
    }
    // Regular paragraph
    else {
      elements.push(
        <p key={key++} className="mb-3 leading-relaxed text-foreground/90">
          {formatInlineMarkdown(line)}
        </p>,
      )
    }
  }

  return <div className="text-[15px]">{elements}</div>
}

function formatInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  let remaining = text
  let key = 0

  while (remaining.length > 0) {
    // Bold **text**
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/)
    if (boldMatch && boldMatch.index !== undefined) {
      if (boldMatch.index > 0) {
        parts.push(remaining.substring(0, boldMatch.index))
      }
      parts.push(
        <strong key={key++} className="font-semibold text-foreground">
          {boldMatch[1]}
        </strong>,
      )
      remaining = remaining.substring(boldMatch.index + boldMatch[0].length)
      continue
    }

    // Italic *text*
    const italicMatch = remaining.match(/\*(.+?)\*/)
    if (italicMatch && italicMatch.index !== undefined) {
      if (italicMatch.index > 0) {
        parts.push(remaining.substring(0, italicMatch.index))
      }
      parts.push(
        <em key={key++} className="italic text-foreground/90">
          {italicMatch[1]}
        </em>,
      )
      remaining = remaining.substring(italicMatch.index + italicMatch[0].length)
      continue
    }

    // Inline code `code`
    const codeMatch = remaining.match(/`(.+?)`/)
    if (codeMatch && codeMatch.index !== undefined) {
      if (codeMatch.index > 0) {
        parts.push(remaining.substring(0, codeMatch.index))
      }
      parts.push(
        <code key={key++} className="bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded text-sm font-mono border border-blue-200/50 dark:border-blue-800/30">
          {codeMatch[1]}
        </code>,
      )
      remaining = remaining.substring(codeMatch.index + codeMatch[0].length)
      continue
    }

    // Links [text](url)
    const linkMatch = remaining.match(/\[([^\]]+)\]$$([^)]+)$$/)
    if (linkMatch && linkMatch.index !== undefined) {
      if (linkMatch.index > 0) {
        parts.push(remaining.substring(0, linkMatch.index))
      }
      parts.push(
        <a
          key={key++}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
        >
          {linkMatch[1]}
        </a>,
      )
      remaining = remaining.substring(linkMatch.index + linkMatch[0].length)
      continue
    }

    // No more matches, add remaining text
    parts.push(remaining)
    break
  }

  return <>{parts}</>
}

export function ChatInterface() {
  const searchParams = useSearchParams()
  const chatId = searchParams?.get("chat")
  
  // React Query mutations for optimistic updates
  const saveChatMutation = useSaveChat()

  const [currentChatId, setCurrentChatId] = useState<string | null>(chatId)
  const [currentModel, setCurrentModel] = useState("Claude Sonnet 4")
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingChat, setIsLoadingChat] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [userProfile, setUserProfile] = useState<{ avatar_url?: string; full_name?: string; email?: string } | null>(null)

  const [showPromptSelector, setShowPromptSelector] = useState(false)
  const [showAppsDialog, setShowAppsDialog] = useState(false)
  const [showMentionMenu, setShowMentionMenu] = useState(false)
  const [mentionSearchQuery, setMentionSearchQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null)

  // Load user profile with caching
  useEffect(() => {
    const loadUserProfile = async () => {
      const cachedProfile = await cache.get(
        'user-profile',
        async () => {
          const supabase = createClient()
          const { data: { user } } = await supabase.auth.getUser()
          
          if (!user) return null
          
          const { data: profile } = await supabase
            .from('profiles')
            .select('avatar_url, full_name')
            .eq('id', user.id)
            .single()
          
          return {
            avatar_url: profile?.avatar_url,
            full_name: profile?.full_name,
            email: user.email
          }
        },
        CACHE_TTL.LONG
      )
      
      if (cachedProfile) {
        setUserProfile(cachedProfile)
      }
    }
    loadUserProfile()
  }, [])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [messages])

  useEffect(() => {
    if (chatId) {
      const loadChat = async () => {
        setIsLoadingChat(true)
        try {
          const existingChat = await getChatById(chatId)
          if (existingChat) {
            setCurrentChatId(chatId)
            setCurrentModel(existingChat.model)
            setMessages(
              existingChat.messages.map((msg) => ({
                id: msg.id,
                role: msg.role,
                content: msg.content,
                createdAt: msg.timestamp,
              })),
            )
          }
        } finally {
          setIsLoadingChat(false)
        }
      }
      loadChat()

      // Subscribe to real-time updates
      if (chatId) {
        realtimeChannelRef.current = subscribeToChat(chatId, {
          onUpdate: (payload) => {
            console.log('Chat updated:', payload)
            // Refresh chat data if needed (disabled to prevent loops)
          },
          onMessageInsert: (payload) => {
            // Disabled realtime message insertion to prevent infinite loops
            // Messages are managed locally and synced via optimistic updates
            console.log('Message inserted via realtime:', payload)
          },
        })
      }

      return () => {
        if (realtimeChannelRef.current) {
          realtimeChannelRef.current.unsubscribe()
        }
      }
    }
  }, [chatId])

  useEffect(() => {
    if (messages.length === 0) return

    const saveChatData = async () => {
      const existingChat = currentChatId ? await getChatById(currentChatId) : null
      
      const chatToSave: Chat = {
        id: currentChatId || generateUUID(),
        title: existingChat?.title || generateChatTitle(messages[0]?.content || "New chat"),
        model: currentModel,
        createdAt: existingChat?.createdAt || new Date(),
        updatedAt: new Date(),
        messages: messages.map((msg) => ({
          id: msg.id,
          role: msg.role,
          content: msg.content,
          timestamp: msg.createdAt,
        })),
      }

      // Use React Query mutation for optimistic updates and automatic cache sync
      saveChatMutation.mutate(chatToSave)

      if (!currentChatId) {
        setCurrentChatId(chatToSave.id)
        window.history.replaceState(null, "", `/dashboard?chat=${chatToSave.id}`)
      }
    }
    
    // Debounce saves to avoid too many writes
    const timeoutId = setTimeout(saveChatData, 500)
    return () => clearTimeout(timeoutId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, currentChatId, currentModel])

  const [showFileMenu, setShowFileMenu] = useState(false)
  const [showIntegrationPopover, setShowIntegrationPopover] = useState(false)
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([])
  const [showImageModelSelector, setShowImageModelSelector] = useState(false)
  const [selectedImageModel, setSelectedImageModel] = useState("imagen-4")

  const [webSearchEnabled, setWebSearchEnabled] = useState(false)
  const [deepResearchEnabled, setDeepResearchEnabled] = useState(false)
  const [canvasEnabled, setCanvasEnabled] = useState(false)
  const [imageEnabled, setImageEnabled] = useState(false)

  const [showSourcesPanel, setShowSourcesPanel] = useState(false)
  const [selectedSources, setSelectedSources] = useState<any[]>([])

  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setInput(value)

    const cursorPosition = e.target.selectionStart || 0
    const textBeforeCursor = value.substring(0, cursorPosition)
    const lastAtIndex = textBeforeCursor.lastIndexOf("@")

    if (lastAtIndex !== -1) {
      const charBeforeAt = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : " "
      if (charBeforeAt === " " || lastAtIndex === 0) {
        const searchText = textBeforeCursor.substring(lastAtIndex + 1)
        setMentionSearchQuery(searchText)
        setShowMentionMenu(true)
      } else {
        setShowMentionMenu(false)
      }
    } else {
      setShowMentionMenu(false)
    }
  }

  const handleMentionSelect = (item: any, category: string) => {
    const lastAtIndex = input.lastIndexOf("@")
    if (lastAtIndex !== -1) {
      const beforeAt = input.substring(0, lastAtIndex)
      const afterAt = input.substring(lastAtIndex).split(" ").slice(1).join(" ")
      const newInput = `${beforeAt}@${item.name} ${afterAt}`.trim()
      setInput(newInput)
    }
    setShowMentionMenu(false)
    setMentionSearchQuery("")
    inputRef.current?.focus()
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const userMessage: Message = {
      id: generateUUID(),
      role: "user",
      content: input.trim(),
      createdAt: new Date(),
    }

    console.log("[v0] Submitting message:", userMessage.content)
    setMessages((prev) => [...prev, userMessage])
    console.log("[v0] Messages after adding user message:", messages.length + 1)
    setInput("")
    setIsLoading(true)
    setError(null)

    const toolFlags = {
      webSearch: webSearchEnabled,
      deepResearch: deepResearchEnabled,
      canvas: canvasEnabled,
      imageGeneration: imageEnabled,
      imageModel: selectedImageModel,
    }

    const filesData = attachedFiles.map((file) => ({
      name: file.name,
      type: file.type,
      size: file.size,
      content: file.content,
    }))

    setWebSearchEnabled(false)
    setDeepResearchEnabled(false)
    setCanvasEnabled(false)
    setImageEnabled(false)
    const currentFiles = [...attachedFiles]
    setAttachedFiles([])

    const assistantMessageId = generateUUID()

    try {
      console.log("[v0] Sending chat request with tools:", toolFlags)

      // Get enabled apps from localStorage
      const enabledAppsStr = localStorage.getItem('agentflow_enabled_apps')
      const enabledApps = enabledAppsStr ? JSON.parse(enabledAppsStr) : []
      console.log('[v0] Sending enabled apps:', enabledApps)

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({
            role: m.role,
            content: m.content,
          })),
          tools: toolFlags,
          files: filesData.length > 0 ? filesData : undefined,
          enabledApps, // Send enabled apps from localStorage
        }),
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      // Extract sources from response headers
      const sourcesHeader = response.headers.get('X-Search-Sources')
      if (sourcesHeader) {
        try {
          const sources = JSON.parse(sourcesHeader)
          setSelectedSources(sources)
          if (sources.length > 0) {
            setShowSourcesPanel(true)
          }
        } catch (e) {
          console.error('Failed to parse sources:', e)
        }
      } else {
        // Clear sources if no search was performed
        setSelectedSources([])
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()
      let assistantContent = ""
      let messageAdded = false

      if (reader) {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          assistantContent += chunk

          console.log("[v0] Received chunk, total length:", assistantContent.length)

          if (!messageAdded && assistantContent.trim()) {
            const assistantMessage: Message = {
              id: assistantMessageId,
              role: "assistant",
              content: assistantContent,
              createdAt: new Date(),
            }
            console.log("[v0] Adding assistant message to state")
            setMessages((prev) => [...prev, assistantMessage])
            messageAdded = true
          } else if (messageAdded) {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantMessageId ? { ...m, content: assistantContent } : m)),
            )
          }
        }
      }

      console.log("[v0] Chat completed successfully, final content length:", assistantContent.length)
      console.log("[v0] Total messages in state:", messages.length + 2)
    } catch (err) {
      console.error("[v0] Chat error:", err)
      setError(err instanceof Error ? err.message : "Failed to send message")
      setMessages((prev) => prev.filter((m) => !(m.role === "assistant" && m.content === "")))
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return

    const newFiles: AttachedFile[] = []

    for (const file of Array.from(files)) {
      const fileData: AttachedFile = {
        name: file.name,
        size: (file.size / 1024).toFixed(1) + " KB",
        type: file.type,
        uploading: true,
      }

      newFiles.push(fileData)

      try {
        if (file.type.startsWith("text/") || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
          const text = await file.text()
          fileData.content = text
        } else if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
          // For PDFs, read as text (basic extraction)
          const text = await file.text()
          fileData.content = `PDF Content:\n${text}`
        } else if (file.type.includes("word") || file.name.endsWith(".docx") || file.name.endsWith(".doc")) {
          // For Word docs, read as text
          const text = await file.text()
          fileData.content = `Document Content:\n${text}`
        } else if (file.type.includes("spreadsheet") || file.name.endsWith(".xlsx") || file.name.endsWith(".csv")) {
          const text = await file.text()
          fileData.content = `Spreadsheet Content:\n${text}`
        } else {
          // For other files, try to read as text
          try {
            const text = await file.text()
            fileData.content = text
          } catch {
            fileData.content = `[Binary file: ${file.name} - ${fileData.size}]`
          }
        }
      } catch (error) {
        console.error("[v0] Error reading file:", error)
        fileData.content = `[Could not read file: ${file.name}]`
      }

      fileData.uploading = false
    }

    setAttachedFiles([...attachedFiles, ...newFiles])
    setShowFileMenu(false)
  }

  const handleCloudFileSelect = async (provider: string) => {
    // TODO: Implement actual cloud file integration
    console.warn(`Cloud file integration for ${provider} not yet implemented`)
    setShowIntegrationPopover(false)
    setShowFileMenu(false)
  }

  const removeFile = (index: number) => {
    setAttachedFiles(attachedFiles.filter((_, i) => i !== index))
  }

  const handleWebSearchToggle = () => {
    setWebSearchEnabled(!webSearchEnabled)
    if (!webSearchEnabled) {
      setDeepResearchEnabled(false)
      setCanvasEnabled(false)
      setImageEnabled(false)
    }
  }

  const handleDeepResearchToggle = () => {
    setDeepResearchEnabled(!deepResearchEnabled)
    if (!deepResearchEnabled) {
      setWebSearchEnabled(false)
      setCanvasEnabled(false)
      setImageEnabled(false)
    }
  }

  const handleCanvasToggle = () => {
    setCanvasEnabled(!canvasEnabled)
    if (!canvasEnabled) {
      setWebSearchEnabled(false)
      setDeepResearchEnabled(false)
      setImageEnabled(false)
    }
  }

  const handleImageToggle = () => {
    setImageEnabled(!imageEnabled)
    if (!imageEnabled) {
      setWebSearchEnabled(false)
      setDeepResearchEnabled(false)
      setCanvasEnabled(false)
      setShowImageModelSelector(true)
    }
  }

  const handleSelectPrompt = (prompt: string) => {
    setInput(prompt)
    inputRef.current?.focus()
  }

  const hasText = input.trim().length > 0

  const getMessageContent = (message: any): string => {
    if (typeof message.content === "string") {
      return message.content
    }

    if (Array.isArray(message.content)) {
      return message.content
        .filter((part: any) => part.type === "text")
        .map((part: any) => part.text || part.content)
        .join("")
    }

    return ""
  }

  return (
    <div className="flex h-full flex-col font-sans">
      {error && (
        <div className="bg-destructive/10 border-destructive/20 border px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-destructive">
          <strong>Error:</strong> {error}
        </div>
      )}

      {messages.length === 0 && (
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="text-center max-w-md">
            <div className="mb-4 sm:mb-6 flex justify-center">
              <Logo size="lg" showText />
            </div>
            <p className="mt-3 sm:mt-4 text-sm sm:text-base text-muted-foreground">Ask anything and get started</p>
          </div>
        </div>
      )}

      {messages.length > 0 && (
        <div ref={messagesContainerRef} className="flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-4 lg:px-6 py-4 sm:py-6 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
          <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
            {messages.map((message) => {
              const content = getMessageContent(message)

              return (
                <div key={message.id} className={cn(
                  "flex gap-2 sm:gap-3 items-start group",
                  message.role === "user" ? "flex-row-reverse" : "flex-row"
                )}>
                  <div className="flex-shrink-0">
                    {message.role === "user" ? (
                      <Avatar className="h-7 w-7 sm:h-8 sm:w-8 ring-2 ring-background shadow-sm">
                        <AvatarImage src={userProfile?.avatar_url} alt={userProfile?.full_name || userProfile?.email || "User"} />
                        <AvatarFallback className="avatar-gradient text-white text-xs font-semibold">
                          {(userProfile?.full_name || userProfile?.email || "U").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-muted flex items-center justify-center border border-border/50 shadow-sm">
                        <svg className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-muted-foreground" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M16 8L22 14L16 20L10 14L16 8Z" fill="currentColor" opacity="0.95" />
                          <circle cx="16" cy="22" r="2" fill="currentColor" opacity="0.95" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Message content */}
                  <div className={cn(
                    "flex-1 min-w-0 max-w-[90%] sm:max-w-[85%]",
                    message.role === "user" ? "flex flex-col items-end" : "flex flex-col items-start"
                  )}>
                    {message.role === "user" ? (
                      <div
                        className="relative"
                        onMouseEnter={() => setHoveredMessageId(message.id)}
                        onMouseLeave={() => setHoveredMessageId(null)}
                      >
                        <div className="message-user text-sm sm:text-[15px] leading-relaxed">
                          {content}
                        </div>

                        {hoveredMessageId === message.id && (
                          <div className="flex items-center justify-end gap-2 mt-1 text-muted-foreground/50 transition-opacity duration-200">
                            <span className="text-[10px] sm:text-xs">
                              {new Date(message.createdAt).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full">
                        {!content.trim() && isLoading ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 mb-3">
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-1" />
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-2" />
                              <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-thinking-dot-3" />
                              <span className="text-xs text-muted-foreground ml-2">Thinking...</span>
                            </div>
                            <ChatMessageSkeleton />
                          </div>
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none prose-headings:font-semibold prose-headings:text-foreground prose-p:text-foreground/90 prose-p:leading-relaxed prose-pre:bg-muted/50 prose-pre:border prose-pre:border-border prose-code:text-foreground prose-strong:text-foreground prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-li:text-foreground/90">
                            {renderMarkdown(content)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
            {/* Invisible div for auto-scroll */}
            <div ref={messagesEndRef} />
          </div>
        </div>
      )}

      <div className="border-t border-border bg-background/95 backdrop-blur-sm p-2 sm:p-3 md:p-4 shadow-lg safe-area-bottom">
        <div className="mx-auto max-w-4xl">
          <form onSubmit={handleFormSubmit}>
            <div className="relative rounded-xl sm:rounded-2xl border border-border/80 bg-background shadow-md hover:shadow-lg transition-shadow">
              {attachedFiles.length > 0 && (
                <div className="border-b border-border/50 px-3 sm:px-5 py-2 sm:py-3 bg-muted/20">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {attachedFiles.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 sm:gap-3 rounded-lg sm:rounded-xl border border-border/60 bg-background/50 px-2 sm:px-3 py-2 sm:py-2.5 shadow-sm hover:shadow transition-shadow max-w-full"
                      >
                        {file.uploading ? (
                          <svg
                            className="animate-spin text-muted-foreground"
                            width="40"
                            height="40"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                          </svg>
                        ) : (
                          <FileTypeIcon fileName={file.name} className="h-8 w-8 sm:h-10 sm:w-10 flex-shrink-0" />
                        )}
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-xs sm:text-sm text-foreground font-medium truncate">{file.name}</span>
                          <span className="text-[10px] sm:text-xs text-muted-foreground">
                            {file.uploading ? "Uploading..." : "Document"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="ml-1 sm:ml-2 rounded-full bg-muted-foreground/10 p-1 sm:p-1.5 hover:bg-muted-foreground/20 transition-colors flex-shrink-0"
                        >
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-muted-foreground sm:w-[14px] sm:h-[14px]"
                          >
                            <path d="M18 6 6 18M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={handleInputChange}
                  placeholder="Ask anything or tag with @"
                  disabled={isLoading}
                  className="w-full rounded-t-xl sm:rounded-t-2xl border-0 bg-transparent px-3 sm:px-4 md:px-5 py-3 sm:py-3.5 md:py-4 text-sm sm:text-[15px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-0 disabled:opacity-50"
                />

                <MentionMenu
                  isOpen={showMentionMenu}
                  onClose={() => {
                    setShowMentionMenu(false)
                    setMentionSearchQuery("")
                  }}
                  onSelect={handleMentionSelect}
                  searchQuery={mentionSearchQuery}
                />
              </div>

              <div className="flex items-center justify-between border-t border-border px-2 sm:px-3 py-2 sm:py-2.5">
                <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto scrollbar-none flex-1 mr-2">
                  <div className="relative">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowFileMenu(!showFileMenu)}
                      className="h-8 w-8 min-w-[32px] p-0 hover:bg-muted/50 text-muted-foreground hover:text-foreground flex items-center justify-center"
                      title="Attach file"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-4 sm:h-4">
                        <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                    </Button>

                    {showFileMenu && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => {
                            setShowFileMenu(false)
                            setShowIntegrationPopover(false)
                          }}
                        />
                        <div className="absolute bottom-full left-0 mb-2 z-50 w-48 rounded-lg border border-border bg-background shadow-lg">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setShowIntegrationPopover(!showIntegrationPopover)}
                              className="flex w-full items-center gap-3 px-4 py-3 text-sm text-foreground hover:bg-muted/50 rounded-t-lg transition-colors"
                            >
                              <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                              </svg>
                              <span>Select file</span>
                              <svg
                                className="ml-auto"
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <path d="m9 18 6-6-6-6" />
                              </svg>
                            </button>

                            {showIntegrationPopover && (
                              <div className="absolute left-full top-0 ml-2 w-80 rounded-lg border border-border bg-background shadow-xl">
                                <div className="border-b border-border px-4 py-3">
                                  <h3 className="text-sm font-semibold text-foreground">Connect integration</h3>
                                </div>
                                <div className="p-3 space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => handleCloudFileSelect("Google Drive")}
                                    className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-muted/30 transition-colors"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="h-8 w-8 flex items-center justify-center">
                                        <svg width="20" height="20" viewBox="0 0 87.3 78" fill="none">
                                          <path
                                            d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
                                            fill="#0066da"
                                          />
                                          <path
                                            d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
                                            fill="#00ac47"
                                          />
                                          <path
                                            d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
                                            fill="#ea4335"
                                          />
                                          <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2z" fill="#00832d" />
                                          <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2z" fill="#2684fc" />
                                          <path
                                            d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
                                            fill="#ffba00"
                                          />
                                        </svg>
                                      </div>
                                      <span className="text-sm font-medium text-foreground">Google Drive</span>
                                    </div>
                                    <span className="text-sm text-blue-600 font-medium">Connect</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleCloudFileSelect("OneDrive")}
                                    className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-muted/30 transition-colors"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="h-8 w-8 flex items-center justify-center">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                          <path d="M13.5 3L3 9v6l10.5 6L24 15V9l-10.5-6z" fill="#0364B8" />
                                          <path d="M3 9l10.5 6V21L3 15V9z" fill="#0078D4" />
                                          <path d="M13.5 15L24 9v6l-10.5 6v-6z" fill="#1490DF" />
                                          <path d="M13.5 3v12L3 9l10.5-6z" fill="#28A8EA" />
                                        </svg>
                                      </div>
                                      <span className="text-sm font-medium text-foreground">OneDrive</span>
                                    </div>
                                    <span className="text-sm text-blue-600 font-medium">Connect</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleCloudFileSelect("Dropbox")}
                                    className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 hover:bg-muted/30 transition-colors"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="h-8 w-8 flex items-center justify-center">
                                        <svg width="20" height="20" viewBox="0 0 235 200" fill="none">
                                          <path d="M58.86 0L0 37.5 58.86 75l58.86-37.5L58.86 0z" fill="#0061FF" />
                                          <path
                                            d="M176.14 0L117.72 37.5l58.86 37.5L235 37.5 176.14 0z"
                                            fill="#0061FF"
                                          />
                                          <path d="M0 112.5L58.86 150l58.86-37.5-58.86-37.5z" fill="#0061FF" />
                                          <path
                                            d="M176.14 75l-58.86 37.5 58.86 37.5L235 112.5 176.14 75z"
                                            fill="#0061FF"
                                          />
                                          <path d="M58.86 162.5L117.72 200l58.86-37.5-58.86-37.5z" fill="#0061FF" />
                                        </svg>
                                      </div>
                                      <span className="text-sm font-medium text-foreground">Dropbox</span>
                                    </div>
                                    <span className="text-sm text-blue-600 font-medium">Connect</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                          <label className="flex w-full items-center gap-3 px-4 py-3 text-sm text-foreground hover:bg-muted/50 rounded-b-lg transition-colors cursor-pointer">
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                            </svg>
                            <span>Upload file</span>
                            <input type="file" multiple onChange={handleFileUpload} className="hidden" />
                          </label>
                        </div>
                      </>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleWebSearchToggle}
                    className={cn(
                      "h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal transition-colors whitespace-nowrap",
                      webSearchEnabled
                        ? "bg-muted text-foreground hover:bg-muted/80"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M2 12a10 10 0 0 1 18 0M12 2a10 10 0 0 1 10 10M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    </svg>
                    <span className="hidden sm:inline">Web search</span>
                    <span className="sm:hidden">Web</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDeepResearchToggle}
                    className={cn(
                      "h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal transition-colors whitespace-nowrap",
                      deepResearchEnabled
                        ? "bg-muted text-foreground hover:bg-muted/80"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <circle cx="11" cy="11" r="8" />
                      <path d="m21 21-4.35-4.35" />
                    </svg>
                    <span className="hidden sm:inline">Deep research</span>
                    <span className="sm:hidden">Research</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCanvasToggle}
                    className={cn(
                      "h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal transition-colors whitespace-nowrap",
                      canvasEnabled
                        ? "bg-muted text-foreground hover:bg-muted/80"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                    <span>Canvas</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleImageToggle}
                    className={cn(
                      "h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal transition-colors whitespace-nowrap",
                      imageEnabled
                        ? "bg-muted text-foreground hover:bg-muted/80"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="m21 15-5-5L7 21l-4 1 1-4L21 15z" />
                    </svg>
                    <span>Image</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPromptSelector(true)}
                    className="h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                    title="Browse prompt library"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <path d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                    <span className="hidden sm:inline">Prompts</span>
                    <span className="sm:hidden">Prompts</span>
                  </Button>

                  <AppsCommandDialog
                    open={showAppsDialog}
                    onOpenChange={setShowAppsDialog}
                    onAppSelect={(app) => {
                      console.log('[Chat] App selected:', app.app_name)
                      const allTools = [
                        ...app.actions.map(a => ({ ...a, type: 'action', app_name: app.app_name })),
                        ...app.triggers.map(t => ({ ...t, type: 'trigger', app_name: app.app_name }))
                      ]
                      console.log('[Chat] Agent now has access to these tools:', allTools)
                      setInput(`I can now use ${app.app_name} (${app.actions.length} actions, ${app.triggers.length} triggers). What would you like me to do?`)
                      inputRef.current?.focus()
                    }}
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAppsDialog(true)}
                        className="h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                        title="Available apps & actions"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                        </svg>
                        <span className="hidden sm:inline">Apps</span>
                        <span className="sm:hidden">Apps</span>
                      </Button>
                    }
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        const response = await fetch('/api/integrations/refresh', { method: 'POST' })
                        const data = await response.json()
                        console.log('[Chat] ✅ Integrations refreshed:', data)
                        // Force reload the page to get new integrations
                        window.location.reload()
                      } catch (error) {
                        console.error('[Chat] ❌ Failed to refresh:', error)
                      }
                    }}
                    className="h-8 gap-1 sm:gap-2 px-2 sm:px-3 text-[10px] sm:text-xs font-normal hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                    title="Refresh connected apps"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-[14px] sm:h-[14px] flex-shrink-0">
                      <path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16" />
                    </svg>
                    <span className="hidden sm:inline">Refresh</span>
                  </Button>
                </div>

                <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 sm:h-9 sm:w-9 rounded-full p-0 hover:bg-muted/50 text-muted-foreground hover:text-foreground relative group flex items-center justify-center"
                    title="Voice input"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sm:w-4 sm:h-4">
                      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                      <path d="m19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" />
                    </svg>
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isLoading}
                    className={cn(
                      "h-9 w-9 sm:h-10 sm:w-10 rounded-full p-0 transition-all flex items-center justify-center",
                      hasText
                        ? "bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/30 hover:shadow-lg hover:scale-105 active:scale-95"
                        : "bg-muted/50 hover:bg-muted text-muted-foreground/60 hover:text-foreground",
                    )}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="sm:w-[18px] sm:h-[18px]">
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ImageModelSelector
        selectedModel={selectedImageModel}
        onSelectModel={(model) => {
          setSelectedImageModel(model)
          setImageEnabled(true)
        }}
        isOpen={showImageModelSelector}
        onClose={() => setShowImageModelSelector(false)}
      />

      <PromptSelector
        isOpen={showPromptSelector}
        onClose={() => setShowPromptSelector(false)}
        onSelectPrompt={handleSelectPrompt}
      />


      <Sheet open={showSourcesPanel} onOpenChange={setShowSourcesPanel}>
        <SheetContent side="right" className="w-[400px] sm:w-[540px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Sources</SheetTitle>
          </SheetHeader>
          <div className="mt-6 space-y-4">
            {selectedSources.map((source, idx) => (
              <a
                key={idx}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg border border-border p-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="h-5 w-5 rounded-full bg-muted border border-border flex items-center justify-center text-[10px] font-semibold flex-shrink-0 mt-0.5">
                    {source.domain.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-muted-foreground">{source.domain}</span>
                    </div>
                    <h4 className="text-sm font-semibold text-foreground mb-2 line-clamp-2">{source.title}</h4>
                    <p className="text-sm text-muted-foreground line-clamp-3">{source.snippet}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
