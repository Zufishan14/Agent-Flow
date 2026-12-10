'use client'

import React, { useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/dashboard/dashboard-layout'
import { ComponentLibrary } from '@/components/workflows/component-library'
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  Background,
  Controls,
  Connection,
  useNodesState,
  useEdgesState,
  MarkerType,
  BackgroundVariant,
  ReactFlowProvider
} from 'reactflow'
import 'reactflow/dist/style.css'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { 
  ChevronDown, 
  ChevronRight, 
  Edit2, 
  Trash2, 
  Save, 
  Settings as SettingsIcon,
  Eye,
  Plus,
  Zap,
  Play
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toastSuccess, toastError } from '@/lib/toast'

// Initial nodes - only Start and End
const initialNodes: Node[] = [
  {
    id: 'start',
    type: 'input',
    data: { label: 'Start' },
    position: { x: 250, y: 50 },
    style: {
      background: '#10b981',
      color: 'white',
      border: 'none',
      borderRadius: '8px',
      padding: '12px 24px',
      fontSize: '14px',
      fontWeight: '600',
    },
  },
  {
    id: 'end',
    type: 'output',
    data: { label: 'End' },
    position: { x: 250, y: 500 },
    style: {
      background: '#ef4444',
      color: 'white',
      border: 'none',
      borderRadius: '8px',
      padding: '12px 24px',
      fontSize: '14px',
      fontWeight: '600',
    },
  },
]

const initialEdges: Edge[] = []

function WorkflowBuilder() {
  const router = useRouter()
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)
  const [saving, setSaving] = useState(false)
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [workflowName, setWorkflowName] = useState('')
  const [workflowDescription, setWorkflowDescription] = useState('')
  const reactFlowWrapper = useRef<HTMLDivElement>(null)
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null)
  let nodeIdCounter = 1000

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  // Handle drag over
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }, [])

  // Handle drop
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()

      const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect()
      const componentData = event.dataTransfer.getData('application/reactflow')

      if (!componentData || !reactFlowBounds || !reactFlowInstance) {
        return
      }

      const component = JSON.parse(componentData)
      const position = reactFlowInstance.project({
        x: event.clientX - reactFlowBounds.left,
        y: event.clientY - reactFlowBounds.top,
      })

      const newNode: Node = {
        id: `node_${nodeIdCounter++}`,
        type: 'default',
        position,
        data: {
          label: component.name,
          name: component.name,
          description: component.description,
          componentType: component.componentType,
          componentKey: component.key,
          app_id: component.app_id,
          app_name: component.app_name,
          integration_id: component.integration_id,
          config_id: component.id,
          account_id: component.account_id,
          config: component.config_data,
        },
        style: {
          background: component.componentType === 'trigger' ? '#fef3c7' : '#dbeafe',
          border: `2px solid ${component.componentType === 'trigger' ? '#f59e0b' : '#3b82f6'}`,
          borderRadius: '8px',
          padding: '12px',
          minWidth: '180px',
        },
      }

      setNodes((nds) => nds.concat(newNode))
    },
    [reactFlowInstance, setNodes]
  )

  // Save workflow
  const handleSave = async () => {
    if (!workflowName.trim()) {
      toastError('Validation Error', 'Please enter a workflow name')
      return
    }

    setSaving(true)
    try {
      const response = await fetch('/api/workflows/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workflowName,
          description: workflowDescription,
          trigger_type: 'manual',
          nodes,
          edges,
          status: 'draft',
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to save workflow')
      }

      const data = await response.json()
      toastSuccess('Success', data.message)
      setShowSaveDialog(false)
      
      // Optionally redirect to workflow list
      setTimeout(() => {
        router.push('/dashboard/workflows')
      }, 1000)
    } catch (error: any) {
      toastError('Error', error.message || 'Failed to save workflow')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Left Sidebar - Component Library */}
      <div className="w-[350px] border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold">Components</h2>
          <p className="text-sm text-muted-foreground">Drag & drop to canvas</p>
        </div>
        <ComponentLibrary />
      </div>

      {/* Main Canvas - React Flow */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b bg-card flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Create Workflow</h1>
            <p className="text-sm text-muted-foreground">Build your automation workflow</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/dashboard/workflows')}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowSaveDialog(true)}
              className="bg-[#7c73fc] hover:bg-[#6b62e8]"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Workflow
            </Button>
          </div>
        </div>

        {/* Canvas */}
        <div ref={reactFlowWrapper} className="flex-1 relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            fitView
            className="bg-muted/30 dark:bg-muted/10"
          >
            <Background variant={BackgroundVariant.Dots} gap={16} size={1} className="dark:opacity-30" />
            <Controls className="bg-card border border-border shadow-lg rounded-lg" />
          </ReactFlow>
        </div>
      </div>

      {/* Save Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Workflow</DialogTitle>
            <DialogDescription>
              Give your workflow a name and description
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Workflow Name *</Label>
              <Input
                id="name"
                placeholder="My Awesome Workflow"
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this workflow do?"
                value={workflowDescription}
                onChange={(e) => setWorkflowDescription(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSaveDialog(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-[#7c73fc] hover:bg-[#6b62e8]"
            >
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function CreateWorkflowPage() {
  return (
    <DashboardLayout pageTitle="Create Workflow">
      <ReactFlowProvider>
        <WorkflowBuilder />
      </ReactFlowProvider>
    </DashboardLayout>
  )
}
