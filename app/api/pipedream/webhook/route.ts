import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 60

// Webhook handler for Pipedream workflow executions
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      workflow_id,
      execution_id,
      status,
      started_at,
      completed_at,
      error,
      input,
      output,
      logs,
      metadata
    } = body

    // Verify webhook signature (if configured)
    const signature = request.headers.get("x-pipedream-signature")
    // TODO: Implement signature verification for security

    const supabase = await createClient()

    // Find the workflow in our database by pipedream_workflow_id
    const { data: workflow, error: workflowError } = await supabase
      .from("workflows")
      .select("id, user_id")
      .eq("pipedream_workflow_id", workflow_id)
      .single()

    if (workflowError || !workflow) {
      console.error("[Webhook] Workflow not found:", workflow_id)
      return NextResponse.json(
        { error: "Workflow not found" },
        { status: 404 }
      )
    }

    // Record the execution
    const { data: execution, error: executionError } = await supabase
      .from("workflow_executions")
      .insert({
        workflow_id: workflow.id,
        status: status || "running",
        started_at: started_at || new Date().toISOString(),
        completed_at,
        error_message: error,
        input_data: input || {},
        output_data: output || {},
        execution_logs: logs || [],
        pipedream_execution_id: execution_id,
        metadata: metadata || {}
      })
      .select()
      .single()

    if (executionError) {
      console.error("[Webhook] Failed to record execution:", executionError)
      return NextResponse.json(
        { error: "Failed to record execution" },
        { status: 500 }
      )
    }

    console.log("[Webhook] Execution recorded:", execution.id)

    // Update workflow last_sync_at in pipedream_integrations
    await supabase
      .from("pipedream_integrations")
      .update({ last_sync_at: new Date().toISOString() })
      .eq("pipedream_workflow_id", workflow_id)

    return NextResponse.json({
      success: true,
      execution_id: execution.id
    })
  } catch (error) {
    console.error("[Webhook] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook processing failed" },
      { status: 500 }
    )
  }
}

// GET endpoint to verify webhook is working
export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "Pipedream webhook endpoint is active"
  })
}
