import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const maxDuration = 60

/**
 * POST /api/workflows/save
 * Save a workflow configuration to the database
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      name,
      description,
      trigger_type,
      nodes,
      edges,
      trigger_config,
      status = 'draft',
      workflow_id, // If provided, update existing workflow
    } = body

    if (!name) {
      return NextResponse.json(
        { error: 'Workflow name is required' },
        { status: 400 }
      )
    }

    // Prepare workflow config
    const config = {
      nodes: nodes || [],
      edges: edges || [],
      trigger_config: trigger_config || {},
      version: '1.0',
      created_with: 'visual_builder',
    }

    let workflowData

    if (workflow_id) {
      // Update existing workflow
      const { data, error } = await supabase
        .from('workflows')
        .update({
          name,
          description,
          trigger_type,
          config,
          status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', workflow_id)
        .eq('user_id', user.id) // Ensure user owns this workflow
        .select()
        .single()

      if (error) throw error
      workflowData = data
    } else {
      // Create new workflow
      const { data, error } = await supabase
        .from('workflows')
        .insert({
          user_id: user.id,
          name,
          description,
          trigger_type: trigger_type || 'manual',
          config,
          status,
        })
        .select()
        .single()

      if (error) throw error
      workflowData = data
    }

    // If nodes are provided, save workflow steps
    if (nodes && nodes.length > 0) {
      // Delete existing steps for this workflow
      await supabase
        .from('workflow_steps')
        .delete()
        .eq('workflow_id', workflowData.id)

      // Insert new steps
      const steps = nodes
        .filter((node: any) => node.data?.componentType) // Only save component nodes
        .map((node: any, index: number) => ({
          workflow_id: workflowData.id,
          step_order: index,
          step_type: node.data.componentType === 'trigger' ? 'trigger' : 'action',
          step_name: node.data.label || node.data.name || `Step ${index + 1}`,
          config: {
            node_id: node.id,
            position: node.position,
            component_key: node.data.componentKey,
            app_id: node.data.app_id,
            app_name: node.data.app_name,
            integration_id: node.data.integration_id,
            config_id: node.data.config_id,
            ...node.data.config,
          },
        }))

      if (steps.length > 0) {
        const { error: stepsError } = await supabase
          .from('workflow_steps')
          .insert(steps)

        if (stepsError) {
          console.error('Error saving workflow steps:', stepsError)
          // Don't fail the whole request, just log the error
        }
      }
    }

    return NextResponse.json({
      workflow: workflowData,
      message: workflow_id ? 'Workflow updated successfully' : 'Workflow created successfully',
    })
  } catch (error: any) {
    console.error('[API] Error saving workflow:', error)
    return NextResponse.json(
      { error: 'Failed to save workflow', details: error.message },
      { status: 500 }
    )
  }
}
