/**
 * Seed built-in prompts into Supabase database
 * Run this script once to populate the database with default prompts
 */
import { createClient } from '@/lib/supabase/server'
import { BUILT_IN_TEMPLATES } from './prompt-templates'

export async function seedBuiltInPrompts() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('User must be authenticated to seed prompts')
  }

  // Get or create a public workspace for built-in prompts
  // For now, we'll use the user's default workspace
  const { data: workspaces } = await supabase
    .from('workspaces')
    .select('id')
    .eq('owner_id', user.id)
    .limit(1)

  const workspaceId = workspaces?.[0]?.id

  if (!workspaceId) {
    throw new Error('No workspace found for seeding prompts')
  }

  // Insert built-in prompts
  for (const template of BUILT_IN_TEMPLATES) {
    const { error } = await supabase
      .from('prompts')
      .upsert({
        id: template.id,
        workspace_id: workspaceId,
        title: template.title,
        content: template.content,
        description: template.description,
        variables: template.variables,
        tags: template.tags,
        is_public: true, // Built-in prompts are public
        is_built_in: true,
        created_by: user.id,
      }, {
        onConflict: 'id',
      })

    if (error) {
      console.error(`Error seeding prompt ${template.id}:`, error)
    } else {
      console.log(`✓ Seeded prompt: ${template.title}`)
    }
  }

  console.log('Built-in prompts seeding completed')
}

