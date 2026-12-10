import { createBackendClient, ProjectEnvironment } from '@pipedream/sdk/server'

export interface PipedreamTrigger {
  key: string
  name: string
  description: string
  operation: {
    type: string
    inputFields?: any[]
  }
  app?: {
    name: string
    slug: string
  }
}

export interface PipedreamActionDetailed {
  key: string
  name: string
  description: string
  operation: {
    type: string
    inputFields?: any[]
    outputFields?: any[]
  }
  app?: {
    name: string
    slug: string
  }
}

// Initialize Pipedream SDK client with correct parameter name
function getPipedreamClient() {
  const env = process.env.PIPEDREAM_ENVIRONMENT?.toLowerCase()
  const validEnv = (env === 'development' || env === 'production') ? env : 'production'
  
  console.log(`[Pipedream] ✅ Initializing with environment: ${validEnv}`)
  
  return createBackendClient({
    projectId: process.env.PIPEDREAM_PROJECT_ID!,
    environment: validEnv as ProjectEnvironment,
    credentials: {
      clientId: process.env.PIPEDREAM_CLIENT_ID!,
      clientSecret: process.env.PIPEDREAM_CLIENT_SECRET!,
    },
  })
}

/**
 * Fetch all actions for a specific app from Pipedream using SDK
 * Actions are called "components" with type "action" in Pipedream SDK
 */
export async function fetchActionsForApp(
  appSlug: string
): Promise<PipedreamActionDetailed[]> {
  try {
    const client = getPipedreamClient()
    
    // Use getComponents with app filter and action type, with pagination
    const response = await client.getComponents({ 
      app: appSlug,
      type: 'action' as any, // Filter for actions only
      limit: 100 // Increase limit to get more results
    })
    
    let actions = response.data || []
    
    // Debug: Log first component to see structure
    if (actions.length > 0) {
      console.log(`[Pipedream] Debug: First action component:`, {
        key: actions[0].key,
        name: actions[0].name,
        type: actions[0].type,
        hasConfigProps: !!actions[0].configurable_props
      })
    }
    
    // Additional client-side filtering to ensure we only get actions
    // In case the SDK doesn't filter properly
    const beforeFilter = actions.length
    actions = actions.filter((component: any) => {
      // Check if it's truly an action (not a source/trigger)
      return component.type === 'action' || 
             (!component.type && !component.configurable_props?.some((prop: any) => 
               prop.name === 'timer' || prop.name === 'http'))
    })
    
    if (beforeFilter !== actions.length) {
      console.log(`[Pipedream] Filtered ${beforeFilter - actions.length} non-action components`)
    }
    
    console.log(`[Pipedream] ✅ Found ${actions.length} actions for ${appSlug}`)
    return actions as PipedreamActionDetailed[]
  } catch (error: any) {
    console.error(`[Pipedream] ❌ Error fetching actions for ${appSlug}:`, error?.message || error)
    return []
  }
}

/**
 * Fetch all triggers for a specific app from Pipedream using SDK
 * Triggers are called "sources" in Pipedream SDK
 */
export async function fetchTriggersForApp(
  appSlug: string
): Promise<PipedreamTrigger[]> {
  try {
    const client = getPipedreamClient()
    
    // Use getComponents with app filter and source type, with pagination
    const response = await client.getComponents({ 
      app: appSlug,
      type: 'source' as any, // Triggers are called "sources" in Pipedream
      limit: 100 // Increase limit to get more results
    })
    
    let triggers = response.data || []
    
    // Debug: Log first component to see structure
    if (triggers.length > 0) {
      console.log(`[Pipedream] Debug: First trigger component:`, {
        key: triggers[0].key,
        name: triggers[0].name,
        type: triggers[0].type,
        hasConfigProps: !!triggers[0].configurable_props
      })
    }
    
    // Additional client-side filtering to ensure we only get sources/triggers
    // In case the SDK doesn't filter properly
    const beforeFilter = triggers.length
    triggers = triggers.filter((component: any) => {
      // Check if it's truly a source/trigger
      return component.type === 'source' || 
             component.configurable_props?.some((prop: any) => 
               prop.name === 'timer' || prop.name === 'http' || prop.name === 'db')
    })
    
    if (beforeFilter !== triggers.length) {
      console.log(`[Pipedream] Filtered ${beforeFilter - triggers.length} non-trigger components`)
    }
    
    console.log(`[Pipedream] ✅ Found ${triggers.length} triggers for ${appSlug}`)
    return triggers as PipedreamTrigger[]
  } catch (error: any) {
    console.error(`[Pipedream] ❌ Error fetching triggers for ${appSlug}:`, error?.message || error)
    return []
  }
}

/**
 * Get details about a specific action
 */
export async function fetchActionDetails(
  actionKey: string
): Promise<PipedreamActionDetailed | null> {
  try {
    const client = getPipedreamClient()
    
    // Use the actions.get() method from SDK
    const action = await client.actions.get({ id: actionKey })
    return action as PipedreamActionDetailed || null
  } catch (error: any) {
    console.error(`[Pipedream] Error fetching action details for ${actionKey}:`, error?.message || error)
    return null
  }
}

/**
 * Execute a Pipedream action using SDK
 */
export async function executeAction(
  actionKey: string,
  externalUserId: string,
  accountId: string,
  params: Record<string, any>
): Promise<any> {
  try {
    const client = getPipedreamClient()
    
    // Use the actions.run() method from SDK
    const result = await client.actions.run({
      id: actionKey,
      externalUserId: externalUserId,
      accountId: accountId,
      configuredProps: params,
    })

    console.log(`[Pipedream] ✅ Action ${actionKey} executed successfully`)
    return result
  } catch (error: any) {
    console.error(`[Pipedream] ❌ Error executing action ${actionKey}:`, error?.message || error)
    throw error
  }
}

/**
 * Store or update app configuration in Supabase
 */
export async function storeAppConfiguration(
  supabaseClient: any,
  integrationId: string,
  configurationType: 'action' | 'trigger',
  configKey: string,
  configName: string,
  configData: any,
  isEnabled: boolean = true
) {
  try {
    // Check if configuration exists
    const { data: existing } = await supabaseClient
      .from('app_configurations')
      .select('id')
      .eq('integration_id', integrationId)
      .eq('configuration_type', configurationType)
      .eq('config_key', configKey)
      .single()

    if (existing) {
      // Update existing configuration
      const { data, error } = await supabaseClient
        .from('app_configurations')
        .update({
          config_name: configName,
          config_data: configData,
          is_enabled: isEnabled,
        })
        .eq('id', existing.id)
        .select()
        .single()

      if (error) throw error
      return data
    } else {
      // Insert new configuration
      const { data, error } = await supabaseClient
        .from('app_configurations')
        .insert({
          integration_id: integrationId,
          configuration_type: configurationType,
          config_key: configKey,
          config_name: configName,
          config_data: configData,
          is_enabled: isEnabled,
        })
        .select()
        .single()

      if (error) throw error
      return data
    }
  } catch (error) {
    console.error('[Pipedream] Error storing app configuration:', error)
    throw error
  }
}

/**
 * Toggle action/trigger enable state
 */
export async function toggleConfiguration(
  supabaseClient: any,
  configurationId: string,
  isEnabled: boolean
) {
  try {
    const { data, error } = await supabaseClient
      .from('app_configurations')
      .update({ is_enabled: isEnabled })
      .eq('id', configurationId)
      .select()
      .single()

    if (error) throw error
    return data
  } catch (error) {
    console.error('[Pipedream] Error toggling configuration:', error)
    throw error
  }
}

/**
 * Get all configurations for an integration
 */
export async function getIntegrationConfigurations(
  supabaseClient: any,
  integrationId: string,
  configurationType?: 'action' | 'trigger'
) {
  try {
    let query = supabaseClient
      .from('app_configurations')
      .select('*')
      .eq('integration_id', integrationId)

    if (configurationType) {
      query = query.eq('configuration_type', configurationType)
    }

    const { data, error } = await query

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('[Pipedream] Error fetching configurations:', error)
    return []
  }
}

/**
 * Delete a configuration
 */
export async function deleteConfiguration(
  supabaseClient: any,
  configurationId: string
) {
  try {
    const { error } = await supabaseClient
      .from('app_configurations')
      .delete()
      .eq('id', configurationId)

    if (error) throw error
    return true
  } catch (error) {
    console.error('[Pipedream] Error deleting configuration:', error)
    throw error
  }
}
