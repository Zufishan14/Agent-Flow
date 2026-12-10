"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { MessageSquare, Sparkles, Copy, X, ChevronDown, ChevronUp } from "lucide-react"

interface AgentTemplate {
  id: string
  name: string
  description: string
  category: string
  gradient: string
  icon: string
  inputType: string
  instructions: string
  conversationStarters: string[]
  tools: string[]
  defaultModel: string
}

interface AgentConfigModalProps {
  agent: AgentTemplate | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUseTemplate?: (agent: AgentTemplate) => void
  onDuplicate?: (agent: AgentTemplate) => void
  onChat?: (agent: AgentTemplate) => void
}

export function AgentConfigModal({
  agent,
  open,
  onOpenChange,
  onUseTemplate,
  onDuplicate,
  onChat,
}: AgentConfigModalProps) {
  const [showInstructions, setShowInstructions] = useState(false)

  if (!agent) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] p-0 gap-0">
        <DialogTitle className="sr-only">{agent.name} - Agent Template</DialogTitle>
        
        {/* Header with gradient */}
        <div className={`relative bg-gradient-to-br ${agent.gradient} p-8 text-white`}>
          <button
            onClick={() => onOpenChange(false)}
            className="absolute top-4 right-4 rounded-full p-2 hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
          
          <div className="flex items-start gap-4">
            <div className="text-6xl">{agent.icon}</div>
            <div className="flex-1">
              <h2 className="text-3xl font-bold mb-2">{agent.name}</h2>
              <p className="text-white/90 text-lg">{agent.description}</p>
              <div className="flex gap-2 mt-4">
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  {agent.category}
                </Badge>
                <Badge variant="secondary" className="bg-white/20 text-white border-0">
                  {agent.defaultModel}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <ScrollArea className="max-h-[50vh]">
          <div className="p-6 space-y-6">
            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  onChat?.(agent)
                  onOpenChange(false)
                }}
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Start Chat
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="w-full"
                onClick={() => {
                  onUseTemplate?.(agent)
                  onOpenChange(false)
                }}
              >
                <Copy className="mr-2 h-4 w-4" />
                Use Template
              </Button>
            </div>

            <Separator />

            {/* Conversation Starters */}
            {agent.conversationStarters && agent.conversationStarters.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Try asking:
                </h3>
                <div className="grid gap-2">
                  {agent.conversationStarters.map((starter, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        onChat?.(agent)
                        onOpenChange(false)
                      }}
                      className="p-3 rounded-lg border border-border bg-muted/50 hover:bg-muted transition-colors text-left text-sm group"
                    >
                      <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                        "{starter}"
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tools & Capabilities */}
            {agent.tools && agent.tools.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-foreground">Tools & Integrations</h3>
                  <div className="flex flex-wrap gap-2">
                    {agent.tools.map((tool, idx) => (
                      <Badge key={idx} variant="secondary" className="text-xs px-3 py-1">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Instructions (Collapsible) */}
            {agent.instructions && (
              <>
                <Separator />
                <div className="space-y-3">
                  <button
                    onClick={() => setShowInstructions(!showInstructions)}
                    className="w-full flex items-center justify-between text-sm font-semibold text-foreground hover:text-primary transition-colors"
                  >
                    <span>Agent Instructions</span>
                    {showInstructions ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  
                  {showInstructions && (
                    <div className="rounded-lg border border-border bg-muted/30 p-4">
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        {agent.instructions}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="p-4 border-t bg-muted/30">
          <p className="text-xs text-muted-foreground text-center">
            Click "Start Chat" to begin using this agent, or "Use Template" to create your own customized version
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
