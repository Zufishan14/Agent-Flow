import { NextRequest, NextResponse } from "next/server"
import { PipedreamClient } from "@/lib/pipedream-client"
import { createClient } from "@/lib/supabase/server"
import { cookies } from "next/headers"

export const maxDuration = 60

// Deploy a workflow to Pipedream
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
    const { 
      workflow_id, 
      name, 
      description, 
      steps,
      trigger_type = "manual"
    } = body

    if (!name || !steps || steps.length === 0) {
      return NextResponse.json(
        { error: "Name and steps are required" },
        { status: 400 }
      )
    }

    const client = new PipedreamClient()

    // Create workflow in Pipedream
    const pipedreamWorkflow = await client.createWorkflow(token, {
      name,
      description,
      steps
    })

    if (!pipedreamWorkflow) {
      return NextResponse.json(
        { error: "Failed to create Pipedream workflow" },
        { status: 500 }
      )
    }

    // Get the webhook URL if it's a webhook trigger
    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/pipedream/webhook`

    // If workflow_id provided, update existing workflow
    if (workflow_id) {
      const { data: existingWorkflow, error: fetchError } = await supabase
        .from("workflows")
        .select("*")
        .eq("id", workflow_id)
        .eq("user_id", user.id)
        .single()

      if (fetchError || !existingWorkflow) {
        return NextResponse.json(
          { error: "Workflow not found" },
          { status: 404 }
        )
      }

      // Update workflow
      const { data: updatedWorkflow, error: updateError } = await supabase
        .from("workflows")
        .update({
          pipedream_workflow_id: pipedreamWorkflow.id,
          status: "active",
          trigger_type,
          updated_at: new Date().toISOString()
        })
        .eq("id", workflow_id)
        .select()
        .single()

      if (updateError) {
        console.error("[Deploy] Failed to update workflow:", updateError)
        return NextResponse.json(
          { error: "Failed to update workflow" },
          { status: 500 }
        )
      }

      // Create or update pipedream integration
      const { error: integrationError } = await supabase
        .from("pipedream_integrations")
        .upsert({
          workflow_id: workflow_id,
          pipedream_workflow_id: pipedreamWorkflow.id,
          webhook_url: webhookUrl,
          is_active: true,
          last_sync_at: new Date().toISOString()
        })

      if (integrationError) {
        console.error("[Deploy] Failed to create integration:", integrationError)
      }

      return NextResponse.json({
        success: true,
        workflow: updatedWorkflow,
        pipedream_workflow: pipedreamWorkflow,
        webhook_url: webhookUrl
      })
    } else {
      // Create new workflow
      const { data: newWorkflow, error: createError } = await supabase
        .from("workflows")
        .insert({
          name,
          description,
          status: "active",
          trigger_type,
          pipedream_workflow_id: pipedreamWorkflow.id,
          user_id: user.id,
          config: { steps }
        })
        .select()
        .single()

      if (createError) {
        console.error("[Deploy] Failed to create workflow:", createError)
        return NextResponse.json(
          { error: "Failed to create workflow" },
          { status: 500 }
        )
      }

      // Create pipedream integration
      const { error: integrationError } = await supabase
        .from("pipedream_integrations")
        .insert({
          workflow_id: newWorkflow.id,
          pipedream_workflow_id: pipedreamWorkflow.id,
          webhook_url: webhookUrl,
          is_active: true,
          last_sync_at: new Date().toISOString()
        })

      if (integrationError) {
        console.error("[Deploy] Failed to create integration:", integrationError)
      }

      return NextResponse.json({
        success: true,
        workflow: newWorkflow,
        pipedream_workflow: pipedreamWorkflow,
        webhook_url: webhookUrl
      })
    }
  } catch (error) {
    console.error("[Deploy] Error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Deployment failed" },
      { status: 500 }
    )
  }
}
