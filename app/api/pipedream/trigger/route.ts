import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"
import { createClient } from "@/lib/supabase/server"
import { cookies } from "next/headers"

export const maxDuration = 60

// Trigger a Pipedream workflow execution
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("pipedream_access_token")?.value
    
    if (!token) {
      return NextResponse.json(
        { error: "Not authenticated with Pipedream" },
        { status: 401 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { workflow_id, input_data = {} } = body

    if (!workflow_id) {
      return NextResponse.json(
        { error: "workflow_id is required" },
        { status: 400 }
      )
    }

    // Get workflow from database
    const { data: workflow, error: workflowError } = await supabase
      .from("workflows")
      .select("*, pipedream_integrations(*)")
      .eq("id", workflow_id)
      .eq("user_id", user.id)
      .single()

    if (workflowError || !workflow) {
      return NextResponse.json(
        { error: "Workflow not found" },
        { status: 404 }
      )
    }

    if (!workflow.pipedream_workflow_id) {
      return NextResponse.json(
        { error: "Workflow not deployed to Pipedream" },
        { status: 400 }
      )
    }

    // Get integration details
    const integration = workflow.pipedream_integrations?.[0]
    const webhookUrl = integration?.webhook_url

    if (!webhookUrl) {
      return NextResponse.json(
        { error: "Webhook URL not configured" },
        { status: 400 }
      )
    }

    // Record execution start in database
    const { data: execution, error: executionError } = await supabase
      .from("workflow_executions")
      .insert({
        workflow_id: workflow.id,
        status: "running",
        started_at: new Date().toISOString(),
        input_data,
        metadata: {
          triggered_by: "api",
          user_id: user.id
        }
      })
      .select()
      .single()

    if (executionError) {
      console.error("[Trigger] Failed to record execution:", executionError)
      return NextResponse.json(
        { error: "Failed to record execution" },
        { status: 500 }
      )
    }

    // Trigger the Pipedream workflow via webhook
    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          execution_id: execution.id,
          workflow_id: workflow.pipedream_workflow_id,
          input: input_data,
          triggered_at: new Date().toISOString(),
          user_id: user.id
        })
      })

      if (!response.ok) {
        throw new Error(`Webhook failed with status: ${response.status}`)
      }

      const result = await response.json()

      // Update execution with result
      await supabase
        .from("workflow_executions")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          output_data: result,
          metadata: {
            triggered_by: "api",
            user_id: user.id,
            webhook_response: result
          }
        })
        .eq("id", execution.id)

      return NextResponse.json({
        success: true,
        execution_id: execution.id,
        result
      })
    } catch (webhookError) {
      // Update execution status to failed
      await supabase
        .from("workflow_executions")
        .update({
          status: "failed",
          completed_at: new Date().toISOString(),
          error_message: webhookError instanceof Error ? webhookError.message : "Webhook trigger failed"
        })
        .eq("id", execution.id)

      console.error("[Trigger] Webhook error:", webhookError)
      return NextResponse.json(
        { error: "Failed to trigger workflow", details: webhookError instanceof Error ? webhookError.message : "Unknown error" },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error("[Trigger] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to trigger workflow" },
      { status: 500 }
    )
  }
}
