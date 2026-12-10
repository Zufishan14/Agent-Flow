import Portkey from 'portkey-ai'

export function createPortkeyClient() {
  if (!process.env.PORTKEY_API_KEY) {
    throw new Error('PORTKEY_API_KEY is not configured')
  }

  return new Portkey({
    apiKey: process.env.PORTKEY_API_KEY,
  })
}

export interface PortkeyModelOptions {
  model?: string
  temperature?: number
  maxTokens?: number
  virtualKey?: string
}

/**
 * Get the appropriate virtual key for a given model
 */
export function getVirtualKeyForModel(model?: string, providedVirtualKey?: string): string | undefined {
  if (providedVirtualKey) {
    return providedVirtualKey
  }

  if (!model) {
    return process.env.PORTKEY_VIRTUAL_KEY_OPENAI || process.env.PORTKEY_VIRTUAL_KEY_GROQ
  }

  // Auto-detect virtual key based on model name
  const modelLower = model.toLowerCase()
  
  if (modelLower.includes('gpt') || modelLower.includes('openai')) {
    return process.env.PORTKEY_VIRTUAL_KEY_OPENAI
  } else if (modelLower.includes('claude') || modelLower.includes('anthropic')) {
    return process.env.PORTKEY_VIRTUAL_KEY_ANTHROPIC
  } else if (modelLower.includes('gemini') || modelLower.includes('google')) {
    return process.env.PORTKEY_VIRTUAL_KEY_GOOGLE
  } else if (modelLower.includes('cohere')) {
    return process.env.PORTKEY_VIRTUAL_KEY_COHERE
  } else if (modelLower.includes('groq')) {
    return process.env.PORTKEY_VIRTUAL_KEY_GROQ
  } else if (modelLower.includes('llama') || modelLower.includes('mistral') || modelLower.includes('together')) {
    return process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER || process.env.PORTKEY_VIRTUAL_KEY_AWS
  } else if (modelLower.includes('aws') || modelLower.includes('bedrock')) {
    return process.env.PORTKEY_VIRTUAL_KEY_AWS
  }

  // Fallback to OpenAI (we have a valid key for this)
  return process.env.PORTKEY_VIRTUAL_KEY_OPENAI || process.env.PORTKEY_VIRTUAL_KEY_GROQ
}

/**
 * Check if Portkey is properly configured
 */
export function isPortkeyConfigured(): boolean {
  return !!(
    process.env.PORTKEY_API_KEY &&
    (process.env.PORTKEY_VIRTUAL_KEY_ANTHROPIC ||
     process.env.PORTKEY_VIRTUAL_KEY_OPENAI ||
     process.env.PORTKEY_VIRTUAL_KEY_GOOGLE ||
     process.env.PORTKEY_VIRTUAL_KEY_GROQ ||
     process.env.PORTKEY_VIRTUAL_KEY_AWS ||
     process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER)
  )
}

