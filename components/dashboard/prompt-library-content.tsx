"use client"

import { useState, useEffect } from "react"
import { Search, Plus, ChevronDown, MoreHorizontal, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/lib/auth/context"
import { useProfile } from "@/lib/auth/hooks"

interface Prompt {
  id: string
  title: string
  content: string
  description?: string
  visibility: "only-you" | "workspace" | "public"
  folderId?: string | null
  variables?: any[]
  tags?: string[]
  isBuiltIn?: boolean
  createdBy: {
    name: string
    avatar?: string
  }
}

interface Folder {
  id: string
  name: string
  type: "private" | "workspace" | "built-in"
  prompts: Prompt[]
}

export function PromptLibraryContent() {
  const { user } = useAuth()
  const { profile } = useProfile()
  
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddPrompt, setShowAddPrompt] = useState(false)
  const [showAddFolder, setShowAddFolder] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [newPromptTitle, setNewPromptTitle] = useState("")
  const [newPromptContent, setNewPromptContent] = useState("")
  const [newPromptVisibility, setNewPromptVisibility] = useState<"only-you" | "workspace">("only-you")
  const [newFolderName, setNewFolderName] = useState("")
  const [newFolderSharing, setNewFolderSharing] = useState<"only-you" | "workspace">("only-you")

  // Fetch prompts on mount
  useEffect(() => {
    fetchPrompts()
  }, [])

  const fetchPrompts = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/prompts')
      if (!response.ok) {
        throw new Error('Failed to fetch prompts')
      }
      const data = await response.json()
      setPrompts(data.prompts || [])
    } catch (error) {
      console.error('Error fetching prompts:', error)
    } finally {
      setLoading(false)
    }
  }

  // Organize prompts into folders
  const builtInPrompts = prompts.filter(p => p.isBuiltIn)
  const myPrompts = prompts.filter(p => !p.isBuiltIn && p.visibility === 'only-you')
  const workspacePrompts = prompts.filter(p => !p.isBuiltIn && p.visibility === 'workspace')

  const [folders, setFolders] = useState<Folder[]>([])

  useEffect(() => {
    setFolders([
      {
        id: "built-in",
        name: "Built-in Templates",
        type: "built-in",
        prompts: builtInPrompts,
      },
      {
        id: "private",
        name: "My Prompts",
        type: "private",
        prompts: myPrompts,
      },
      {
        id: "workspace",
        name: "Workspace Prompts",
        type: "workspace",
        prompts: workspacePrompts,
      },
    ])
  }, [prompts])

  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(["built-in", "private", "workspace"]))

  const toggleFolder = (folderId: string) => {
    const newExpanded = new Set(expandedFolders)
    if (newExpanded.has(folderId)) {
      newExpanded.delete(folderId)
    } else {
      newExpanded.add(folderId)
    }
    setExpandedFolders(newExpanded)
  }

  const handleAddPrompt = async () => {
    if (!newPromptTitle.trim() || !newPromptContent.trim()) return

    try {
      const response = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newPromptTitle,
          content: newPromptContent,
          visibility: newPromptVisibility,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create prompt')
      }

      // Refresh prompts
      await fetchPrompts()

      setNewPromptTitle("")
      setNewPromptContent("")
      setNewPromptVisibility("only-you")
      setShowAddPrompt(false)
    } catch (error) {
      console.error('Error creating prompt:', error)
    }
  }

  const handleAddFolder = () => {
    if (!newFolderName.trim()) return

    const newFolder: Folder = {
      id: Date.now().toString(),
      name: newFolderName,
      type: newFolderSharing === "only-you" ? "private" : "workspace",
      prompts: [],
    }

    setFolders((prev) => [...prev, newFolder])
    setExpandedFolders((prev) => new Set([...prev, newFolder.id]))
    setNewFolderName("")
    setNewFolderSharing("only-you")
    setShowAddFolder(false)
  }

  return (
    <div className="flex h-full flex-col font-sans">
      {/* Header */}
      <div className="border-b border-border px-8 py-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6">
            <h1 className="text-3xl font-semibold text-foreground">Prompt library</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Save your favorite prompts and share your best ones with your colleagues
            </p>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search prompts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto max-w-7xl">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-sm text-muted-foreground">Loading prompts...</p>
            </div>
          ) : (
            <>
              {/* All folders header */}
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-semibold text-foreground">All folders</h2>
                <div className="flex items-center gap-2">
                  <Popover open={showAddFolder} onOpenChange={setShowAddFolder}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm">
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className="mr-2"
                        >
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                        </svg>
                        Add folder
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80" align="end">
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium text-foreground">Folder name</label>
                          <Input
                            placeholder="Folder name"
                            value={newFolderName}
                            onChange={(e) => setNewFolderName(e.target.value)}
                            className="mt-1.5"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium text-foreground">Shared with</label>
                          <Select value={newFolderSharing} onValueChange={(v: any) => setNewFolderSharing(v)}>
                            <SelectTrigger className="mt-1.5">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="only-you">Only you</SelectItem>
                              <SelectItem value="workspace">Workspace</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button onClick={handleAddFolder} className="w-full">
                          Create folder
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>

                  <Button onClick={() => setShowAddPrompt(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add prompt
                  </Button>
                </div>
              </div>

              {/* Folders */}
              <div className="space-y-4">
                {folders.map((folder) => (
                  <div key={folder.id} className="rounded-lg border border-border bg-card">
                    <button
                      onClick={() => toggleFolder(folder.id)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform ${
                            expandedFolders.has(folder.id) ? "" : "-rotate-90"
                          }`}
                        />
                        <span className="font-medium text-foreground">{folder.name}</span>
                        {folder.type === "private" && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                            Only you
                          </span>
                        )}
                        {folder.type === "built-in" && (
                          <span className="flex items-center gap-1 text-xs text-blue-600">
                            <Sparkles className="h-3 w-3" />
                            Built-in
                          </span>
                        )}
                      </div>
                    </button>

                    {expandedFolders.has(folder.id) && (
                      <div className="border-t border-border px-4 py-6">
                        {folder.prompts.length === 0 ? (
                          <p className="text-center text-sm text-muted-foreground">No prompts found</p>
                        ) : (
                          <div className="space-y-2">
                            {folder.prompts.map((prompt) => (
                              <div
                                key={prompt.id}
                                className="flex items-center justify-between rounded-md border border-border bg-background p-3 hover:bg-muted/50 transition-colors"
                              >
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="text-sm font-medium text-foreground">{prompt.title}</p>
                                    {prompt.isBuiltIn && (
                                      <span className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 text-xs text-blue-600">
                                        Built-in
                                      </span>
                                    )}
                                  </div>
                                  {prompt.description && (
                                    <p className="text-xs text-muted-foreground mb-2">{prompt.description}</p>
                                  )}
                                  {prompt.tags && prompt.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {prompt.tags.map((tag) => (
                                        <span
                                          key={tag}
                                          className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                                        >
                                          {tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <Button variant="ghost" size="sm">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add Prompt Dialog */}
      <Dialog open={showAddPrompt} onOpenChange={setShowAddPrompt}>
        <DialogContent className="max-w-4xl font-sans">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Add prompt</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Select value={newPromptVisibility} onValueChange={(v: any) => setNewPromptVisibility(v)}>
                <SelectTrigger className="w-40">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="mr-2"
                  >
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="only-you">Only you</SelectItem>
                  <SelectItem value="workspace">Workspace</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Input
                placeholder="Prompt title"
                value={newPromptTitle}
                onChange={(e) => setNewPromptTitle(e.target.value)}
                className="text-base"
              />
            </div>

            <div>
              <Textarea
                placeholder="Enter your prompt here"
                value={newPromptContent}
                onChange={(e) => setNewPromptContent(e.target.value)}
                className="min-h-[200px] resize-none text-sm"
              />
            </div>

            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <Plus className="mr-2 h-4 w-4" />
              Add variable
            </Button>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setShowAddPrompt(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddPrompt}>Save prompt</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
