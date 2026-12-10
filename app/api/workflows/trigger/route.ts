import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getPipedreamClient } from "@/lib/pipedream/client"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { workflowName, data: workflowData } = body

    if (!workflowName) {
      return NextResponse.json({ error: "Workflow name is required" }, { status: 400 })
    }

    // Get workflow from database
    const { data: workflow, error: workflowError } = await supabase
      .from('workflows')
      .select('*')
      .eq('user_id', user.id)
      .eq('name', workflowName)
      .eq('enabled', true)
      .single()

    if (workflowError || !workflow) {
      return NextResponse.json({ error: "Workflow not found or disabled" }, { status: 404 })
    }

    // Trigger Pipedream workflow
    const pipedream = getPipedreamClient()
    let executionResult
    
    try {
      executionResult = await pipedream.triggerWorkflow(
        workflow.pipedream_workflow_id,
        { ...workflowData, userId: user.id }
      )
    } catch (error) {
      console.error('Pipedream trigger error:', error)
      
      // Log failed execution
      await supabase.from('workflow_executions').insert({
        workflow_id: workflow.id,
        user_id: user.id,
        status: 'failure',
        input_data: workflowData,
        error: error instanceof Error ? error.message : 'Unknown error',
      })

      return NextResponse.json({ error: "Failed to trigger workflow" }, { status: 500 })
    }

    // Log execution
    const { data: execution } = await supabase
      .from('workflow_executions')
      .insert({
        workflow_id: workflow.id,
        user_id: user.id,
        pipedream_execution_id: executionResult.id,
        status: 'running',
        input_data: workflowData,
      })
      .select()
      .single()

    return NextResponse.json({ success: true, executionId: execution?.id, pipedreamExecutionId: executionResult.id })
  } catch (error) {
    console.error('Workflow trigger error:', error)
    return NextResponse.json({ error: "Failed to trigger workflow" }, { status: 500 })
  }
}

