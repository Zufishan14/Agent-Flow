/**
 * Pipedream Backend Client - Following official SDK pattern
 */

import { createBackendClient } from '@pipedream/sdk'

let pdBackend: any = null

export function getPipedreamSDK() {
  if (!pdBackend) {
    console.log('[PipedreamSDK] Initializing with:', {
      projectId: process.env.PIPEDREAM_PROJECT_ID,
      environment: process.env.PIPEDREAM_ENVIRONMENT,
      hasClientId: !!process.env.PIPEDREAM_CLIENT_ID,
      hasClientSecret: !!process.env.PIPEDREAM_CLIENT_SECRET
    })
    
    pdBackend = createBackendClient({
      projectId: process.env.PIPEDREAM_PROJECT_ID!,
      environment: 'production',
      credentials: {
        clientId: process.env.PIPEDREAM_CLIENT_ID!,
        clientSecret: process.env.PIPEDREAM_CLIENT_SECRET!,
      },
    })
  }
  return pdBackend
}

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, any>
  actionKey: string
  appSlug: string
}

/**
 * Get all available tools for a user's enabled apps
 */
/**
 * Get tools from database - query app_configurations for enabled actions/triggers
 */
export async function getPipedreamTools(
  userId: string,
  enabledAppSlugs: string[] = []
): Promise<ToolDefinition[]> {
  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  
  console.log('[PipedreamTools] Fetching real tools from database for apps:', enabledAppSlugs)
  
  // Get user's integrations
  const { data: integrations } = await supabase
    .from('integrations')
    .select('id, app_id, app_name')
    .eq('user_id', userId)
    .in('app_id', enabledAppSlugs)
    .eq('status', 'active')
  
  if (!integrations || integrations.length === 0) {
    console.log('[PipedreamTools] No active integrations found')
    return []
  }
  
  const integrationIds = integrations.map(i => i.id)
  
  // Get all enabled configurations (actions/triggers)
  const { data: configs } = await supabase
    .from('app_configurations')
    .select('*')
    .in('integration_id', integrationIds)
    .eq('is_enabled', true)
  
  if (!configs || configs.length === 0) {
    console.log('[PipedreamTools] No enabled configurations found')
    return []
  }
  
  console.log(`[PipedreamTools] Found ${configs.length} enabled configurations`)
  
  // Convert to tool definitions
  const tools: ToolDefinition[] = configs.map(config => {
    const integration = integrations.find(i => i.id === config.integration_id)!
    
    return {
      name: sanitizeToolName(config.config_name || config.config_key),
      description: config.config_data?.description || config.config_name || '',
      parameters: config.config_data?.parameters || {},
      actionKey: config.config_key,
      appSlug: integration.app_id,
    }
  })
  
  console.log(`[PipedreamTools] Created ${tools.length} real tools from database`)
  return tools
}

/**
 * Convert a Pipedream action to a tool definition
 */
function createToolDefinition(action: any, appSlug: string): ToolDefinition {
  const parameters: Record<string, any> = {}
  
  // Build parameters from configurable props
  if (action.configurable_props && action.configurable_props.length > 0) {
    action.configurable_props.forEach((prop: any) => {
      // Skip app and system props
      if (prop.type === 'app' || prop.name === 'app') return
      
      parameters[prop.name] = {
        type: prop.type || 'string',
        description: prop.description || prop.label || '',
        required: !prop.optional,
      }
    })
  }

  return {
    name: sanitizeToolName(action.name || action.key),
    description: action.description || action.name || `Execute ${action.key}`,
    parameters,
    actionKey: action.key,
    appSlug,
  }
}

/**
 * Sanitize action name to be a valid tool name
 */
function sanitizeToolName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_{2,}/g, '_')
    .toLowerCase()
}

/**
 * ROOT FIX: Execute action using Pipedream SDK
 */
export async function executePipedreamAction(
  userId: string,
  appSlug: string,
  actionKey: string,
  params: Record<string, any>
): Promise<any> {
  console.log('[PipedreamTools] 🚀 Executing with SDK:', { actionKey, appSlug, params, userId })
  
  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  
  // Get integration from database
  const { data: integration } = await supabase
    .from('integrations')
    .select('account_id, id, app_id, app_name')
    .eq('user_id', userId)
    .eq('app_id', appSlug)
    .eq('status', 'active')
    .single()
  
  if (!integration?.account_id) {
    throw new Error(`No active integration found for ${appSlug}`)
  }
  
  // Get action config from database to find the correct app prop name
  const { data: actionConfig, error: configError } = await supabase
    .from('app_configurations')
    .select('config_data')
    .eq('integration_id', integration.id)
    .eq('config_key', actionKey)
    .limit(1)
    .maybeSingle()
  
  if (configError) {
    console.log('[PipedreamTools] ⚠️ Could not fetch action config:', configError.message)
  } else {
    console.log('[PipedreamTools] ✅ Loaded action config from database')
  }
  
  console.log('[PipedreamTools] ✅ Using account from database:', integration.account_id)
  
  // Use Pipedream Connect SDK
  const sdk = getPipedreamSDK()
  
  try {
    console.log('[PipedreamTools] 🚀 Executing action with SDK...')
    console.log('[PipedreamTools] Action:', actionKey)
    console.log('[PipedreamTools] User:', userId)
    console.log('[PipedreamTools] Account:', integration.account_id)
    
    // Get app prop name from config_data in database
    let appPropName = integration.app_id // Default fallback
    if (actionConfig?.config_data?.configurable_props) {
      const appProp = actionConfig.config_data.configurable_props.find(
        (prop: any) => prop.type === 'app' && prop.app === integration.app_id
      )
      if (appProp) {
        appPropName = appProp.name
        console.log('[PipedreamTools] ✅ Found app prop name from database:', appPropName)
      } else {
        console.log('[PipedreamTools] ⚠️ No app prop found in config_data, using app_id:', appPropName)
      }
    } else {
      console.log('[PipedreamTools] ⚠️ No config_data found, using app_id:', appPropName)
    }
    
    // Use backend client methods directly
    console.log('[PipedreamTools] 🚀 Calling backend client getAccounts...')
    
    // Get accounts using getAccounts method
    const accountsResponse = await sdk.getAccounts({ external_user_id: userId })
    const account = accountsResponse.data?.find((acc: any) => acc.app.name_slug === appSlug)
    
    if (!account) {
      throw new Error(`No ${appSlug} account found. Please connect the app.`)
    }
    
    console.log('[PipedreamTools] ✅ Using account:', account.id)
    
    // Build configured props with the correct app prop name
    const configuredProps: Record<string, any> = {
      [appPropName]: {
        authProvisionId: account.id
      },
      ...params
    }
    
    console.log('[PipedreamTools] Configured props:', JSON.stringify(configuredProps, null, 2))
    
    // Call runAction directly
    const result = await sdk.runAction({
      externalUserId: userId,
      actionId: { key: actionKey },
      configuredProps
    })
    
    console.log('[PipedreamTools] ✅ Action executed!')
    console.log('[PipedreamTools] Full result keys:', Object.keys(result))
    
    // Check for errors in result
    if (result.os && Array.isArray(result.os)) {
      const errors = result.os.filter((item: any) => item.k === 'error')
      if (errors.length > 0) {
        const errorMsg = errors[0].err?.message || 'Unknown error'
        console.error('[PipedreamTools] ❌ Execution error:', errorMsg)
        throw new Error(`Action failed: ${errorMsg}`)
      }
    }
    
    // Return the actual data - check multiple possible locations
    const actualData = result.ret || result.exports || result
    console.log('[PipedreamTools] Returning data:', JSON.stringify(actualData, null, 2))
    return actualData
  } catch (error: any) {
    console.error('[PipedreamTools] ❌ SDK Error:', error)
    console.error('[PipedreamTools] Error details:', error.response?.data || error.message)
    throw new Error(`Pipedream action error: ${error.message}`)
  }
}
