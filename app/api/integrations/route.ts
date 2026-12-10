import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: integrations, error } = await supabase
      .from('integrations')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching integrations:', error)
      return NextResponse.json({ error: "Failed to fetch integrations" }, { status: 500 })
    }

    // Add caching headers (cache for 5 minutes, revalidate in background)
    return NextResponse.json(
      { integrations: integrations || [] },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
          'CDN-Cache-Control': 'public, s-maxage=300',
          'Vercel-CDN-Cache-Control': 'public, s-maxage=300',
        },
      }
    )
  } catch (error) {
    console.error('Integration fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch integrations" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { app_id, app_name, config, status } = body

    if (!app_id || !app_name) {
      return NextResponse.json({ error: "App ID and name are required" }, { status: 400 })
    }

    // Get user's default workspace
    const { data: workspaces } = await supabase
      .from('workspaces')
      .select('id')
      .eq('owner_id', user.id)
      .limit(1)

    const workspaceId = workspaces?.[0]?.id

    if (!workspaceId) {
      return NextResponse.json({ error: "No workspace found" }, { status: 400 })
    }

    // Check if integration already exists
    const { data: existing } = await supabase
      .from('integrations')
      .select('id')
      .eq('user_id', user.id)
      .eq('app_id', app_id)
      .single()

    let integrationData

    if (existing) {
      // Update existing
      const { data, error } = await supabase
        .from('integrations')
        .update({
          status: status || 'active',
          config: config || {},
          connected_at: status === 'active' ? new Date().toISOString() : null,
          disconnected_at: status === 'disconnected' ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single()

      if (error) throw error
      integrationData = data
    } else {
      // Create new
      const { data, error } = await supabase
        .from('integrations')
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          app_id,
          app_name,
          status: status || 'pending',
          config: config || {},
          connected_at: status === 'active' ? new Date().toISOString() : null,
        })
        .select()
        .single()

      if (error) throw error
      integrationData = data
    }

    return NextResponse.json({ integration: integrationData }, { status: existing ? 200 : 201 })
  } catch (error) {
    console.error('Integration creation error:', error)
    return NextResponse.json({ error: "Failed to create integration" }, { status: 500 })
  }
}

