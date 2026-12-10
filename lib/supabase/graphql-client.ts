import { createClient } from '@supabase/supabase-js'
import { Database } from './database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Initialize Supabase client for auth only
export const supabaseAuth = createClient<Database>(supabaseUrl, supabaseKey)

// GraphQL endpoint
const GRAPHQL_ENDPOINT = `${supabaseUrl}/graphql/v1`

// JSON field names that need stringification
const JSON_FIELDS = new Set([
  'config', 'metadata', 'input_data', 'output_data', 
  'execution_logs', 'rich_content'
])

// Helper to serialize JSON fields for GraphQL
function serializeVariables(variables?: Record<string, any>): Record<string, any> | undefined {
  if (!variables) return undefined
  
  const serialized: Record<string, any> = {}
  
  for (const [key, value] of Object.entries(variables)) {
    // Skip null/undefined
    if (value === null || value === undefined) {
      serialized[key] = value
      continue
    }
    
    // If it's a JSON field and is an object/array, stringify it
    if (JSON_FIELDS.has(key) && typeof value === 'object') {
      serialized[key] = JSON.stringify(value)
    } else {
      serialized[key] = value
    }
  }
  
  return serialized
}

// Helper to parse JSON strings in response data
function parseJsonFields(data: any): any {
  if (!data || typeof data !== 'object') return data
  
  if (Array.isArray(data)) {
    return data.map(item => parseJsonFields(item))
  }
  
  const parsed: any = {}
  for (const [key, value] of Object.entries(data)) {
    // Check if this is a JSON field that came back as a string
    if (JSON_FIELDS.has(key) && typeof value === 'string' && value.trim().startsWith('{')) {
      try {
        parsed[key] = JSON.parse(value)
      } catch {
        parsed[key] = value  // Keep as string if parse fails
      }
    } else if (value && typeof value === 'object') {
      parsed[key] = parseJsonFields(value)
    } else {
      parsed[key] = value
    }
  }
  
  return parsed
}

// GraphQL client with automatic auth token injection and JSON handling
export async function graphqlQuery<T = any>(
  query: string,
  variables?: Record<string, any>
): Promise<T> {
  const { data: { session } } = await supabaseAuth.auth.getSession()
  
  // Serialize JSON fields for mutation/query variables
  const serializedVariables = serializeVariables(variables)
  
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': supabaseKey,
      ...(session?.access_token && {
        'Authorization': `Bearer ${session.access_token}`
      })
    },
    body: JSON.stringify({
      query,
      variables: serializedVariables
    })
  })

  const result = await response.json()
  
  if (result.errors) {
    const errorMsg = result.errors.map((e: any) => e.message).join(', ')
    throw new Error(`GraphQL Error: ${errorMsg}`)
  }
  
  // Parse JSON strings back to objects in the response
  return parseJsonFields(result.data) as T
}

// Real-time subscription helper (still uses Supabase Realtime)
export function subscribeToTable<T = any>(
  table: string,
  filter: string,
  callback: (payload: T) => void
) {
  return supabaseAuth
    .channel(`${table}-changes`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter
      },
      (payload) => callback(payload.new as T)
    )
    .subscribe()
}
