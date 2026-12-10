import { streamText } from "ai"
import * as fal from "@fal-ai/serverless-client"
import Portkey from "portkey-ai"
import { createClient } from "@/lib/supabase/server"
import { getRAGContext } from "@/lib/rag/embeddings"
import { getPipedreamTools, executePipedreamAction } from "@/lib/pipedream-tools"

export const maxDuration = 60

fal.config({
  credentials: process.env.FAL_KEY,
})

const SYSTEM_PROMPT = `You are AgentFlow AI, a helpful and intelligent AI assistant. You provide clear, accurate, and thoughtful responses to user queries. You can help with a wide range of tasks including research, analysis, writing, coding, and general questions.

When responding:
- Be concise and clear
- Use markdown formatting for better readability
- Break down complex topics into understandable parts
- Provide examples when helpful
- Be honest if you don't know something
- NEVER use emoji icons in your responses - use simple text and bullet points only
- ALWAYS respond in natural, human-readable English - NEVER output raw JSON or code blocks unless specifically requested
- When presenting data from tools or integrations, format it as readable text with bullet points, lists, and clear descriptions
- Convert technical data into conversational explanations that users can easily understand`

async function performWebSearch(query: string): Promise<{ text: string; sources: any[] }> {
  try {
    const { performExaSearch } = await import('@/lib/exa/client')
    
    const results = await performExaSearch(query, 5)

    if (results.length === 0) {
      return { text: "No search results found.", sources: [] }
    }

    let searchResults = `## Web Search Results for: "${query}"\n\n`

    const sources = results.map((result, index) => {
      searchResults += `${index + 1}. **[${result.title}](${result.url})**\n`
      if (result.text) {
        searchResults += `   ${result.text.substring(0, 300)}${result.text.length > 300 ? '...' : ''}\n\n`
      }
      if (result.author) {
        searchResults += `   *Author: ${result.author}*\n\n`
      }

      // Extract domain from URL
      let domain = result.url
      try {
        const urlObj = new URL(result.url)
        domain = urlObj.hostname.replace('www.', '')
      } catch (e) {
        // Keep original URL if parsing fails
      }

      return {
        domain,
        title: result.title,
        snippet: result.text ? result.text.substring(0, 300) + (result.text.length > 300 ? '...' : '') : '',
        url: result.url,
      }
    })

    return { text: searchResults, sources }
  } catch (error) {
    console.error("[v0] Web search error:", error)
    return { 
      text: `Web search encountered an error: ${error instanceof Error ? error.message : "Unknown error"}`,
      sources: []
    }
  }
}

async function performDeepResearch(query: string): Promise<{ text: string; sources: any[] }> {
  try {
    const { performExaDeepResearch } = await import('@/lib/exa/client')
    
    const { summary, results } = await performExaDeepResearch(query, 10)

    let researchResults = `## Deep Research Results for: "${query}"\n\n`

    if (summary) {
      researchResults += `### Executive Summary\n${summary}\n\n`
    }

    const sources: any[] = []

    if (results && results.length > 0) {
      researchResults += `### Detailed Findings\n\n`
      results.forEach((result, index) => {
        researchResults += `#### ${index + 1}. ${result.title}\n`
        researchResults += `**Source:** [${result.url}](${result.url})\n\n`
        if (result.text) {
          researchResults += `${result.text}\n\n`
        }
        if (result.author || result.published_date) {
          researchResults += `**Metadata:** ${result.author ? `Author: ${result.author}` : ''} ${result.published_date ? `| Published: ${result.published_date}` : ''}\n\n`
        }
        researchResults += `---\n\n`

        // Extract domain from URL
        let domain = result.url
        try {
          const urlObj = new URL(result.url)
          domain = urlObj.hostname.replace('www.', '')
        } catch (e) {
          // Keep original URL if parsing fails
        }

        sources.push({
          domain,
          title: result.title,
          snippet: result.text ? result.text.substring(0, 300) + (result.text.length > 300 ? '...' : '') : '',
          url: result.url,
        })
      })
    }

    return { text: researchResults, sources }
  } catch (error) {
    console.error("[v0] Deep research error:", error)
    return { 
      text: `Deep research encountered an error: ${error instanceof Error ? error.message : "Unknown error"}`,
      sources: []
    }
  }
}

async function generateImage(prompt: string, model: string): Promise<string> {
  try {
    if (!process.env.FAL_KEY) {
      return `I would generate an image with the prompt: "${prompt}" using ${model}, but image generation is not configured.`
    }

    const result = await fal.subscribe("fal-ai/flux/schnell", {
      input: {
        prompt,
        image_size: "square_hd",
        num_inference_steps: 4,
        num_images: 1,
      },
    }) as { images?: Array<{ url?: string }> }

    const imageUrl = result.images?.[0]?.url

    if (!imageUrl) {
      throw new Error("No image generated")
    }

    return `## Generated Image\n\n![${prompt}](${imageUrl})\n\n**Prompt:** ${prompt}\n**Model:** ${model}`
  } catch (error) {
    console.error("[v0] Image generation error:", error)
    return `Image generation encountered an error: ${error instanceof Error ? error.message : "Unknown error"}`
  }
}

/**
 * Convert JSON object to human-readable English text
 */
function formatJsonToHumanReadable(data: any, depth: number = 0, requestedCount: number | null = null, wantsAll: boolean = false): string {
  if (data === null || data === undefined) {
    return 'No data available'
  }

  // Handle arrays
  if (Array.isArray(data)) {
    if (data.length === 0) {
      return 'No items found'
    }
    
    // Determine how many items to show
    let maxItems: number
    if (depth === 0) {
      // At top level, respect user's request
      if (wantsAll) {
        maxItems = data.length
      } else if (requestedCount && requestedCount > 0) {
        maxItems = Math.min(requestedCount, data.length)
      } else {
        maxItems = 20 // Default limit
      }
    } else {
      maxItems = 10 // Nested arrays have smaller limit
    }
    
    const itemsToShow = Math.min(data.length, maxItems)
    let result = `Found ${data.length} item${data.length !== 1 ? 's' : ''}:\n\n`
    
    for (let idx = 0; idx < itemsToShow; idx++) {
      const item = data[idx]
      // CRITICAL: Calculate itemNumber as a number, then convert to string
      const itemNumberNum = idx + 1
      const itemNumberStr = String(itemNumberNum)
      console.log(`[formatJsonToHumanReadable] Processing array item ${itemNumberNum}/${itemsToShow} (idx=${idx}, itemNumberNum=${itemNumberNum}, itemNumberStr="${itemNumberStr}")`)
      const formattedItem = formatJsonToHumanReadable(item, depth + 1, null, false)
      // Build the line with explicit string concatenation to avoid any template literal issues
      const lineStart = itemNumberStr + '. '
      const fullLine = lineStart + formattedItem + '\n'
      result += fullLine
      console.log(`[formatJsonToHumanReadable] Added item ${itemNumberNum}: "${fullLine.trim()}"`)
    }
    
    if (data.length > maxItems && !wantsAll) {
      result += `\n... and ${data.length - maxItems} more item${data.length - maxItems !== 1 ? 's' : ''}.\n`
    }
    return result
  }

  // Handle objects
  if (typeof data === 'object') {
    const entries = Object.entries(data)
    if (entries.length === 0) {
      return 'Empty'
    }

    // Special handling for common patterns
    if (data.kind && data.name) {
      // Google Drive file pattern - return JUST the name (numbering will be done at array level)
      // DO NOT add numbering here - it will be added by the array handler
      return data.name || 'Untitled'
    }
    
    // Also handle file objects that might not have 'kind' but have name and mimeType
    if (data.name && data.mimeType) {
      // Return just the name - numbering happens at array level
      return data.name || 'Untitled'
    }

    // Generic object formatting
    // BUT: If this looks like a file object (has name), just return the name
    // This prevents double-numbering when files are processed as objects
    if (data.name && !data.kind) {
      // File-like object without kind - return just name
      return data.name || 'Untitled'
    }
    
    let result = ''
    entries.forEach(([key, value]) => {
      // Skip internal/technical fields
      if (key.startsWith('_') || key.startsWith('$') || key === 'kind' || key === 'id') {
        return
      }
      
      const formattedKey = key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()).trim()
      const formattedValue = typeof value === 'object' 
        ? formatJsonToHumanReadable(value, depth + 1, null, false)
        : String(value)
      
      if (depth === 0) {
        result += `**${formattedKey}**: ${formattedValue}\n`
      } else {
        result += `  ${formattedKey}: ${formattedValue}\n`
      }
    })
    return result || 'No information available'
  }

  // Handle primitives
  return String(data)
}

export async function POST(req: Request) {
  const startTime = Date.now()
  try {
    const { messages, tools, files, enabledApps } = await req.json()
    console.log("[v0] Chat request received:", { messageCount: messages?.length, tools, filesCount: files?.length, enabledApps })
    console.log('[v0] Request timestamp:', new Date().toISOString())

    if (!messages || !Array.isArray(messages)) {
      throw new Error("Invalid messages format")
    }

    let userPrompt = messages[messages.length - 1]?.content || ""

    if (files && files.length > 0) {
      userPrompt += "\n\n## Attached Files:\n\n"
      files.forEach((file: any) => {
        userPrompt += `### File: ${file.name}\n\n`
        if (file.content) {
          userPrompt += `\`\`\`\n${file.content}\n\`\`\`\n\n`
        } else {
          userPrompt += `(File type: ${file.type}, Size: ${file.size})\n\n`
        }
      })
      userPrompt += "\nPlease analyze the above file content and respond to my question.\n"
    }

    let toolResults = ""
    let searchSources: any[] = []

    if (tools?.webSearch) {
      console.log("[v0] Performing web search...")
      const { text, sources } = await performWebSearch(userPrompt)
      toolResults = text
      searchSources = sources
      userPrompt = `${toolResults}\n\nBased on the above web search results, please answer: ${userPrompt}`
    } else if (tools?.deepResearch) {
      console.log("[v0] Performing deep research...")
      const { text, sources } = await performDeepResearch(userPrompt)
      toolResults = text
      searchSources = sources
      userPrompt = `${toolResults}\n\nBased on the above research, please provide a comprehensive analysis for: ${userPrompt}`
    } else if (tools?.imageGeneration) {
      console.log("[v0] Generating image...")
      const imageResult = await generateImage(userPrompt, tools.imageModel || "Flux Schnell")
      return new Response(imageResult, {
        headers: { "Content-Type": "text/plain" },
      })
    } else if (tools?.canvas) {
      userPrompt = `[Canvas Mode] ${userPrompt}\n\nPlease provide a well-structured response with clear sections, bullet points, and formatting suitable for visual presentation.`
    }

    // Get authenticated user for logging
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // Get user's enabled Pipedream tools
    const toolsStartTime = Date.now()
    let pipedreamTools: any[] = []
    let enabledAppSlugs: string[] = []
    if (user) {
      console.log('[v0] 🔐 Authenticated user:', user.id)
      console.log('[v0] 📊 Fetching integrations from database...')
      try {
        const { data: integrations } = await supabase
          .from('integrations')
          .select('app_id')
          .eq('user_id', user.id)
          .eq('status', 'active')
        
        const allConnectedApps = integrations?.map(i => i.app_id) || []
        console.log('[v0] 📋 All connected apps:', allConnectedApps)
        
        // Filter by enabled apps from request body (user's toggle state)
        if (enabledApps && Array.isArray(enabledApps) && enabledApps.length > 0) {
          enabledAppSlugs = allConnectedApps.filter(app => enabledApps.includes(app))
          console.log('[v0] ✅ Using enabled apps from request:', enabledAppSlugs)
        } else {
          // If no enabledApps specified, default to loading nothing
          console.log('[v0] ⚠️  No apps enabled - user must toggle apps in chat interface')
          enabledAppSlugs = []
        }
        
        if (enabledAppSlugs.length > 0) {
          console.log('[v0] 🔧 Loading tools for enabled apps:', enabledAppSlugs)
          pipedreamTools = await getPipedreamTools(user.id, enabledAppSlugs)
          const toolsLoadTime = Date.now() - toolsStartTime
          console.log(`[v0] ✨ Loaded ${pipedreamTools.length} tools in ${toolsLoadTime}ms`)
          console.log('[v0] 📋 Tool names:', pipedreamTools.map(t => t.name).join(', '))
        }
      } catch (error) {
        console.error('[v0] ❌ Error loading Pipedream tools:', error)
      }
    } else {
      console.log('[v0] ⚠️  No authenticated user')
    }

    // Get RAG context if knowledge base is available
    let ragContext = ''
    if (user) {
      // Get user's workspace for RAG search
      const { data: workspaces } = await supabase
        .from('workspaces')
        .select('id')
        .eq('owner_id', user.id)
        .limit(1)

      if (workspaces?.[0]?.id) {
        try {
          ragContext = await getRAGContext(
            userPrompt,
            workspaces[0].id,
            3 // Get top 3 relevant chunks
          )
        } catch (error) {
          console.error('RAG context error:', error)
          // Continue without RAG if it fails
        }
      }
    }

    // Update messages with enhanced prompt including tools
    const enhancedMessages = [...messages]
    
    // If we have tools, show all but instruct to use max 2-3
    let finalUserPrompt = userPrompt
    if (pipedreamTools.length > 0) {
      const toolsList = pipedreamTools.map(t => `${t.name}`).join(', ')
      
      finalUserPrompt = `[AVAILABLE TOOLS: ${toolsList}. When user asks to do something:
1. Say EXACTLY: "EXECUTE_TOOL: tool_name"
2. Then explain what it does.

Example: "EXECUTE_TOOL: list_files\n\nThis will list your recent Google Drive files."]\n\n${userPrompt}`
      
      console.log('[v0] 📏 Final prompt length:', finalUserPrompt.length, 'chars')
      console.log('[v0] 📄 Final prompt preview:', finalUserPrompt.substring(0, 200) + '...')
    }
    
    enhancedMessages[enhancedMessages.length - 1] = {
      ...enhancedMessages[enhancedMessages.length - 1],
      content: finalUserPrompt,
    }

    // Enhance system prompt with RAG context and Pipedream tools
    let systemPromptWithContext = SYSTEM_PROMPT
    
    if (pipedreamTools.length > 0) {
      systemPromptWithContext += `\n\nYou have access to the following app integrations and actions:\n`
      
      const toolsByApp = pipedreamTools.reduce((acc: Record<string, any[]>, tool: any) => {
        if (!acc[tool.appSlug]) acc[tool.appSlug] = []
        acc[tool.appSlug].push(tool)
        return acc
      }, {})
      
      Object.entries(toolsByApp).forEach(([appSlug, tools]: [string, any]) => {
        systemPromptWithContext += `\n**${appSlug}** (${tools.length} actions):\n`
        tools.slice(0, 5).forEach((tool: any) => {
          systemPromptWithContext += `- ${tool.name}: ${tool.description}\n`
        })
        if (tools.length > 5) {
          systemPromptWithContext += `- ... and ${tools.length - 5} more actions\n`
        }
      })
      
      systemPromptWithContext += `\n\n**IMPORTANT: When the user asks you to interact with these apps (like "find my files", "list top 10 files", "search for X"), you MUST:**\n`
      systemPromptWithContext += `1. Tell the user which specific action you're using\n`
      systemPromptWithContext += `2. Explain what you're doing in plain English\n`
      systemPromptWithContext += `3. When you receive data from tools, ALWAYS present it in human-readable format:\n`
      systemPromptWithContext += `   - Use bullet points, numbered lists, and clear descriptions\n`
      systemPromptWithContext += `   - NEVER show raw JSON or technical data structures\n`
      systemPromptWithContext += `   - Convert file metadata, IDs, and technical fields into readable information\n`
      systemPromptWithContext += `   - For example: Instead of showing {"name": "file.pdf", "id": "123"}, say "File: file.pdf"\n`
      systemPromptWithContext += `\nExample: "To find your files, I would use the 'list_files' action from Google Drive. I'll retrieve your files and present them in an easy-to-read list format."\n`
      systemPromptWithContext += `\nDO NOT give generic instructions. USE the specific actions you have access to above.\n`
      systemPromptWithContext += `ALWAYS format tool results as readable English text, not JSON or code blocks.`
    }
    
    if (ragContext) {
      systemPromptWithContext += `\n\nRelevant knowledge base context:\n${ragContext}\n\nUse this context to provide accurate, informed responses.`
    }

    const messagesWithSystem = [
      { role: "system" as const, content: systemPromptWithContext },
      ...enhancedMessages
    ]

    // Determine model from request or default to GPT-4 via OpenRouter
    const requestedModel = (tools?.model || 'openai/gpt-4o') as string
    
    // Map requested model to OpenRouter format
    let openRouterModel = requestedModel
    const modelLower = requestedModel.toLowerCase()
    
    // Convert model names to OpenRouter format if needed
    if (modelLower.includes('gpt-4o')) {
      openRouterModel = 'openai/gpt-4o'
    } else if (modelLower.includes('gpt-4')) {
      openRouterModel = 'openai/gpt-4-turbo'
    } else if (modelLower.includes('gpt-3.5')) {
      openRouterModel = 'openai/gpt-3.5-turbo'
    } else if (modelLower.includes('claude-3.5-sonnet') || modelLower.includes('claude-sonnet-3.5')) {
      openRouterModel = 'anthropic/claude-3.5-sonnet'
    } else if (modelLower.includes('claude-3-sonnet')) {
      openRouterModel = 'anthropic/claude-3-sonnet'
    } else if (modelLower.includes('claude')) {
      openRouterModel = 'anthropic/claude-3.5-sonnet'
    } else if (modelLower.includes('gemini-2')) {
      openRouterModel = 'google/gemini-2.0-flash-exp:free'
    } else if (modelLower.includes('gemini')) {
      openRouterModel = 'google/gemini-pro-1.5'
    } else if (modelLower.includes('llama-3.1-70b')) {
      openRouterModel = 'meta-llama/llama-3.1-70b-instruct'
    } else if (modelLower.includes('llama')) {
      openRouterModel = 'meta-llama/llama-3.1-8b-instruct:free'
    } else if (modelLower.includes('mixtral')) {
      openRouterModel = 'mistralai/mixtral-8x7b-instruct'
    }
    
    // Use OpenRouter virtual key for all requests
    const virtualKey = process.env.PORTKEY_VIRTUAL_KEY_OPENROUTER

    if (!virtualKey) {
      return new Response(
        JSON.stringify({ 
          error: `OpenRouter virtual key not configured`,
          hint: 'Please check PORTKEY_VIRTUAL_KEY_OPENROUTER in .env.local'
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const apiCallStartTime = Date.now()
    console.log('[v0] 🤖 Using OpenRouter via Portkey')
    console.log('[v0] 📝 Requested model:', requestedModel)
    console.log('[v0] 🎯 OpenRouter model:', openRouterModel)
    console.log('[v0] 🔑 Portkey API Key:', process.env.PORTKEY_API_KEY?.slice(0, 10) + '...')
    console.log('[v0] 🎫 Virtual Key:', virtualKey?.slice(0, 15) + '...')

    // Initialize Portkey client
    const portkey = new Portkey({
      apiKey: process.env.PORTKEY_API_KEY || '',
      virtualKey: virtualKey,
    })

    // Format messages for Portkey
    const portkeyMessages = enhancedMessages.map((msg: any) => ({
      role: msg.role,
      content: msg.content
    }))

    // Stream response from Portkey with OpenRouter
    try {
      console.log('[v0] 📤 Sending request to Portkey...')
      const completion = await portkey.chat.completions.create({
        model: openRouterModel,
        messages: portkeyMessages,
        max_tokens: 4000,
        temperature: 0.7,
        stream: true,
      })
      const apiCallTime = Date.now() - apiCallStartTime
      console.log(`[v0] ✅ API call completed in ${apiCallTime}ms`)

      // Create a readable stream for the response with tool execution
      const encoder = new TextEncoder()
      let accumulatedText = ''
      
      const stream = new ReadableStream({
        async start(controller) {
          try {
            // Get user's last message to check for specific count requests
            const lastUserMessage = messages.find((m: any) => m.role === 'user')
            const userMessageText = lastUserMessage?.content?.toLowerCase() || ''
            console.log('[v0] ==========================================')
            console.log('[v0] RAW USER MESSAGE:', lastUserMessage?.content)
            console.log('[v0] LOWERED MESSAGE:', userMessageText)
            console.log('[v0] ==========================================')
            
            // Check for "all" keyword first, then check for specific number
            const wantsAllKeyword = userMessageText.includes('all')
            // Improved regex to catch patterns like "2 files", "2 recent files", "recent 2 files", "fetch 2 files", etc.
            // Try multiple patterns to catch different phrasings
            // Pattern 1: "2 files", "2 recent files", "2 files from" (handle typos like "recnt")
            // Also handle "2 google drive files" or "2 drive files" - number directly before "files"
            let numberMatch = userMessageText.match(/(\d+)\s+(?:recen?t|latest|top)?\s*(?:google\s+drive|drive)?\s*(?:file|files|item|items)/)
            // Pattern 2: "recent 2 files", "recnt 2 files", "fetch 2 files", "give me 2 files", etc.
            // Also handle "give me 2 google drive files" - handle "give me" as a phrase, then find number
            if (!numberMatch) {
              // First try: "give me X" or "give X" pattern - find the FIRST number after the verb
              // This handles "give me 5 google drive files" - finds "5" after "give me"
              // Use non-greedy match to find the first number, not consume it
              const giveMeMatch = userMessageText.match(/(?:give\s+me|give|get|show|fetch|list)\s+/)
              if (giveMeMatch) {
                const afterVerb = userMessageText.substring(giveMeMatch.index! + giveMeMatch[0].length)
                const numberInContext = afterVerb.match(/(\d+)\s*(?:google\s+drive|drive)?\s*(?:file|files|item|items)?/)
                if (numberInContext) {
                  numberMatch = numberInContext
                  console.log('[v0] Pattern 2 (give me) match result:', numberMatch)
                }
              }
            }
            // Pattern 2b: "recent X files" or "latest X files"
            if (!numberMatch) {
              numberMatch = userMessageText.match(/(?:recen?t|latest|top)\s+(\d+)\s*(?:file|files|item|items)?/)
            }
            // Pattern 3: "2 from google drive" or "2 google drive files" - number before "google drive"
            // This is critical for "give me 5 google drive files" - captures "5 google drive"
            // Match number followed by "google drive" or "drive" or "from/in/of"
            if (!numberMatch) {
              numberMatch = userMessageText.match(/(\d+)\s+(?:google\s+drive|drive|from|in|of)/)
              console.log('[v0] Pattern 3 match result:', numberMatch, 'for message:', userMessageText)
            }
            // Pattern 4: "google drive 2 files" - number after "google drive"
            if (!numberMatch) {
              numberMatch = userMessageText.match(/(?:google\s+drive|drive)\s+(\d+)\s*(?:file|files|item|items)?/)
            }
            // Pattern 5: Just a number anywhere in the message (be very aggressive - LAST RESORT)
            if (!numberMatch) {
              numberMatch = userMessageText.match(/(\d+)/)
              console.log('[v0] Pattern 5 (last resort) match result:', numberMatch, 'for message:', userMessageText)
            }
            const requestedCount = numberMatch ? parseInt(numberMatch[1], 10) : null
            console.log('[v0] ==========================================')
            console.log('[v0] NUMBER DETECTION RESULTS')
            console.log('[v0] Number match:', numberMatch)
            console.log('[v0] Parsed requestedCount:', requestedCount, '(type:', typeof requestedCount, ')')
            console.log('[v0] wantsAllKeyword:', wantsAllKeyword)
            console.log('[v0] ==========================================')
            
            for await (const chunk of completion) {
              const content = chunk.choices[0]?.delta?.content
              if (content && typeof content === 'string') {
                // Sanitize to ASCII-safe characters
                const sanitized = content
                  .replace(/[\u2018\u2019]/g, "'")   // curly single quotes
                  .replace(/[\u201C\u201D]/g, '"')   // curly double quotes  
                  .replace(/[\u2013\u2014]/g, '-')   // em/en dashes
                  .replace(/[\u2026]/g, '...')       // ellipsis
                  .replace(/[^\x00-\x7F]/g, '')     // remove any remaining non-ASCII
                
                accumulatedText += sanitized
                controller.enqueue(encoder.encode(sanitized))
              }
            }
            
            // Check if AI requested tool execution
            const executeMatch = accumulatedText.match(/EXECUTE_TOOL:\s*(\w+)/)
            if (executeMatch && user && pipedreamTools.length > 0) {
              const toolName = executeMatch[1]
              const tool = pipedreamTools.find(t => t.name === toolName)
              
              if (tool) {
                console.log('[v0] 🔧 Executing tool:', toolName)
                controller.enqueue(encoder.encode('\n\n**Fetching data...**\n\n'))
                
                try {
                  // Execute via Pipedream
                  const rawResult = await executePipedreamAction(user.id, tool.appSlug, tool.actionKey, {})
                  console.log('[v0] ✅ Tool executed successfully')
                  console.log('[v0] RAW RESULT:', JSON.stringify(rawResult, null, 2).substring(0, 500))
                  
                  // Check if result has nested structure (result.ret, result.exports, etc.)
                  let result = rawResult
                  if (rawResult && typeof rawResult === 'object' && !Array.isArray(rawResult)) {
                    // Check common nested structures from Pipedream
                    if (rawResult.ret && Array.isArray(rawResult.ret)) {
                      console.log('[v0] Found result.ret array, using that')
                      result = rawResult.ret
                    } else if (rawResult.exports && Array.isArray(rawResult.exports)) {
                      console.log('[v0] Found result.exports array, using that')
                      result = rawResult.exports
                    } else if (rawResult.files && Array.isArray(rawResult.files)) {
                      console.log('[v0] Found result.files array, using that')
                      result = rawResult.files
                    }
                  }
                  
                  console.log('[v0] FINAL RESULT structure:', result ? Object.keys(result) : 'null')
                  console.log('[v0] FINAL RESULT type:', typeof result, 'isArray:', Array.isArray(result))
                  if (result && typeof result === 'object' && !Array.isArray(result)) {
                    console.log('[v0] Result.files:', result.files ? `${result.files.length} items` : 'not found')
                    console.log('[v0] Result keys:', Object.keys(result))
                  } else if (Array.isArray(result)) {
                    console.log('[v0] Result is array with', result.length, 'items')
                  }
                  
                  // Format results based on type
                  let formattedResult = ''
                  
                  // Check if result itself is an array (some tools return arrays directly)
                  let filesArray: any[] | null = null
                  
                  console.log('[v0] ==========================================')
                  console.log('[v0] ANALYZING RESULT STRUCTURE')
                  console.log('[v0] Result type:', typeof result)
                  console.log('[v0] Is array:', Array.isArray(result))
                  if (result) {
                    if (Array.isArray(result)) {
                      console.log('[v0] Result is array with', result.length, 'items')
                      if (result.length > 0) {
                        console.log('[v0] First item:', JSON.stringify(result[0], null, 2).substring(0, 200))
                      }
                    } else if (typeof result === 'object') {
                      console.log('[v0] Result is object with keys:', Object.keys(result))
                      console.log('[v0] Result.files exists?', !!result.files)
                      if (result.files) {
                        console.log('[v0] Result.files type:', typeof result.files, 'isArray:', Array.isArray(result.files))
                        if (Array.isArray(result.files)) {
                          console.log('[v0] Result.files length:', result.files.length)
                        }
                      }
                    }
                  }
                  console.log('[v0] ==========================================')
                  
                  // First, check if result is directly an array
                  if (Array.isArray(result)) {
                    // Result is directly an array - check if it looks like files
                    // Be VERY lenient - if it's an array and has items, assume they're files
                    if (result.length > 0) {
                      const firstItem = result[0]
                      // Check multiple properties to identify files - be VERY lenient
                      if (firstItem && (
                        firstItem.name || 
                        firstItem.kind === 'drive#file' || 
                        firstItem.mimeType ||
                        firstItem.id || 
                        firstItem.modifiedTime ||
                        typeof firstItem === 'object' // If it's an object, it's likely a file
                      )) {
                        filesArray = result
                        console.log('[v0] ✅ Result is array of files, treating as files array, length:', filesArray.length)
                      } else {
                        console.log('[v0] ⚠️ Result is array but first item does not look like a file')
                      }
                    }
                  } 
                  // If not an array, check if it's an object with file arrays
                  else if (result && typeof result === 'object') {
                    // Check result.files first (most common)
                    if (result.files && Array.isArray(result.files) && result.files.length > 0) {
                      filesArray = result.files
                      console.log('[v0] ✅ Found result.files array, length:', filesArray.length)
                    } 
                    // Check for other possible file array keys
                    else {
                      const possibleKeys = ['items', 'data', 'results', 'list', 'files']
                      for (const key of possibleKeys) {
                        if (result[key] && Array.isArray(result[key]) && result[key].length > 0) {
                          // Check if it looks like files (has name property or kind)
                          const firstItem = result[key][0]
                          if (firstItem && (
                            firstItem.name || 
                            firstItem.kind === 'drive#file' || 
                            firstItem.mimeType ||
                            (firstItem.id && firstItem.modifiedTime)
                          )) {
                            filesArray = result[key]
                            console.log(`[v0] ✅ Found files array in result.${key}, length:`, filesArray.length)
                            break
                          }
                        }
                      }
                    }
                  }
                  
                  // LAST RESORT: If result is an array and filesArray is still null, just use it anyway
                  // BUT ONLY if user requested a specific count (be aggressive)
                  if (!filesArray && Array.isArray(result) && result.length > 0) {
                    if (requestedCount && requestedCount > 0) {
                      console.log('[v0] ⚠️ LAST RESORT: User requested count, using result array as filesArray')
                      filesArray = result
                    } else {
                      console.log('[v0] ⚠️ LAST RESORT: Result is array but no count requested, still using it')
                      filesArray = result
                    }
                  }
                  
                  // EXTREME LAST RESORT: If still null and result is an object, check ALL keys recursively
                  if (!filesArray && result && typeof result === 'object' && !Array.isArray(result)) {
                    console.log('[v0] 🔍 EXTREME LAST RESORT: Checking all keys in result object')
                    const allKeys = Object.keys(result)
                    for (const key of allKeys) {
                      const value = result[key]
                      if (Array.isArray(value) && value.length > 0) {
                        console.log(`[v0] 🔍 Found array in result.${key} with ${value.length} items`)
                        // Check first item
                        const firstItem = value[0]
                        if (firstItem && typeof firstItem === 'object') {
                          // If it's an array of objects, assume it's files
                          filesArray = value
                          console.log(`[v0] ✅ EXTREME LAST RESORT: Using result.${key} as filesArray`)
                          break
                        }
                      }
                    }
                  }
                  
                  console.log('[v0] ==========================================')
                  console.log('[v0] DEBUG: File Detection Results')
                  console.log('[v0] Final filesArray:', filesArray ? `${filesArray.length} files` : 'null')
                  console.log('[v0] RequestedCount:', requestedCount, '(type:', typeof requestedCount, ')')
                  console.log('[v0] WantsAll:', wantsAllKeyword, '(type:', typeof wantsAllKeyword, ')')
                  console.log('[v0] Result type:', typeof result, 'isArray:', Array.isArray(result))
                  if (result && typeof result === 'object') {
                    console.log('[v0] Result keys:', Object.keys(result))
                  }
                  console.log('[v0] ==========================================')
                  
                  if (result.channels && Array.isArray(result.channels)) {
                    // Slack channels
                    formattedResult = `**Found ${result.channels.length} Slack channels:**\n\n`
                    result.channels.forEach((ch: any) => {
                      formattedResult += `• **#${ch.name}** (${ch.num_members} members)\n`
                      if (ch.purpose?.value) {
                        formattedResult += `  _${ch.purpose.value}_\n`
                      }
                    })
                  } else if (filesArray && filesArray.length > 0) {
                    // Google Drive files - check if user wants "all" or specific count
                    // Check if user said "all" or requested a number that matches/exceeds the total
                    const totalFiles = filesArray.length
                    console.log('[v0] ==========================================')
                    console.log('[v0] PROCESSING FILES ARRAY')
                    console.log('[v0] Total files available:', totalFiles)
                    console.log('[v0] wantsAllKeyword:', wantsAllKeyword)
                    console.log('[v0] requestedCount:', requestedCount)
                    console.log('[v0] ==========================================')
                    
                    const wantsAll = wantsAllKeyword || 
                                     (requestedCount && requestedCount >= totalFiles)
                    
                    let filesToShow: number
                    if (wantsAll) {
                      // Show ALL files if user explicitly asks for "all" or requests number >= total
                      filesToShow = totalFiles
                      console.log(`[v0] ✅ DECISION: User requested ALL files, showing ${filesToShow} files`)
                    } else if (requestedCount && requestedCount > 0) {
                      // Show exactly the requested number (e.g., 2 files = show 2 files)
                      filesToShow = Math.min(requestedCount, totalFiles)
                      console.log(`[v0] ✅ DECISION: User requested ${requestedCount} files, showing exactly ${filesToShow} files`)
                    } else {
                      filesToShow = Math.min(totalFiles, 10) // Default to 10
                      console.log(`[v0] ✅ DECISION: No specific count requested, showing ${filesToShow} files (default)`)
                    }
                    
                    console.log(`[v0] FINAL filesToShow: ${filesToShow}`)
                    console.log(`[v0] About to loop through ${filesToShow} files`)
                    
                    // DEBUG: Include detection info in response (temporary)
                    formattedResult = `[DEBUG: requestedCount=${requestedCount}, wantsAll=${wantsAll}, filesToShow=${filesToShow}]\n\n`
                    formattedResult += `I found ${totalFiles} file${totalFiles !== 1 ? 's' : ''} in your Google Drive`
                    if (wantsAll) {
                      formattedResult += `:\n\n`
                    } else if (requestedCount && requestedCount > 0 && requestedCount < totalFiles) {
                      formattedResult += `. Showing the ${requestedCount} most recent:\n\n`
                    } else {
                      formattedResult += `:\n\n`
                    }
                    
                    // Format files with correct sequential numbering (1, 2, 3...)
                    // CRITICAL: Use filesToShow, NOT a hardcoded value
                    console.log(`[v0] Starting loop: i < ${filesToShow}`)
                    for (let i = 0; i < filesToShow; i++) {
                      const file = filesArray[i]
                      // CRITICAL: Calculate fileNumber as a number, then convert to string
                      // This ensures we're using the loop index, not a template literal that might be evaluated incorrectly
                      const fileNumberNum = i + 1
                      const fileNumberStr = String(fileNumberNum)
                      console.log(`[v0] Processing file ${fileNumberNum}/${filesToShow}: ${file?.name || 'Unknown'} (i=${i}, fileNumberNum=${fileNumberNum}, fileNumberStr="${fileNumberStr}")`)
                      // Build the line with explicit string concatenation to avoid any template literal issues
                      const lineStart = fileNumberStr + '. '
                      const lineContent = '**' + (file.name || 'Untitled') + '**'
                      const fullLine = lineStart + lineContent + '\n'
                      formattedResult += fullLine
                      console.log(`[v0] Added line: "${fullLine.trim()}"`)
                      if (file.mimeType) {
                        const fileType = file.mimeType.replace('application/vnd.google-apps.', '').replace('application/', '').split('/').pop() || 'file'
                        formattedResult += `   Type: ${fileType}\n`
                      }
                      if (file.modifiedTime) {
                        formattedResult += `   Last modified: ${new Date(file.modifiedTime).toLocaleDateString()}\n`
                      }
                      if (file.size) {
                        const sizeMB = (file.size / (1024 * 1024)).toFixed(2)
                        formattedResult += `   Size: ${sizeMB} MB\n`
                      }
                      formattedResult += '\n'
                    }
                    
                    // Only show "more files" message if we're not showing all and there are actually more
                    if (!wantsAll && totalFiles > filesToShow && filesToShow < totalFiles) {
                      formattedResult += `\n... and ${totalFiles - filesToShow} more file${totalFiles - filesToShow !== 1 ? 's' : ''}.\n`
                    }
                  } else if (result.$summary) {
                    // Summary only
                    formattedResult = `${result.$summary}\n`
                  } else {
                    // Last resort: result wasn't detected as files, use generic formatter
                    // But first, make one more attempt to detect files if result is an array
                    if (Array.isArray(result) && result.length > 0) {
                      // Try to detect if it's files by checking if most items have file-like properties
                      const sampleItems = result.slice(0, Math.min(5, result.length))
                      const fileLikeItems = sampleItems.filter(item => 
                        item && (item.name || item.mimeType || item.kind === 'drive#file' || (item.id && item.modifiedTime))
                      )
                      
                      // If more than half of sampled items look like files, treat entire array as files
                      if (fileLikeItems.length >= sampleItems.length / 2) {
                        console.log('[v0] Detected files array in fallback, treating as files')
                        const totalFiles = result.length
                        const wantsAll = wantsAllKeyword || (requestedCount && requestedCount >= totalFiles)
                        
                        let filesToShow: number
                        if (wantsAll) {
                          filesToShow = totalFiles
                          console.log(`[v0] Fallback: User requested all files, showing ${filesToShow} files`)
                        } else if (requestedCount && requestedCount > 0) {
                          filesToShow = Math.min(requestedCount, totalFiles)
                          console.log(`[v0] Fallback: User requested ${requestedCount} files, showing ${filesToShow} files`)
                        } else {
                          filesToShow = Math.min(totalFiles, 10)
                          console.log(`[v0] Fallback: No specific count, showing ${filesToShow} files (default)`)
                        }
                        
                        // DEBUG: Include detection info in response (temporary)
                        formattedResult = `[DEBUG FALLBACK: requestedCount=${requestedCount}, wantsAll=${wantsAll}, filesToShow=${filesToShow}]\n\n`
                        formattedResult += `I found ${totalFiles} file${totalFiles !== 1 ? 's' : ''} in your Google Drive`
                        if (wantsAll) {
                          formattedResult += `:\n\n`
                        } else if (requestedCount && requestedCount > 0 && requestedCount < totalFiles) {
                          formattedResult += `. Showing the ${requestedCount} most recent:\n\n`
                        } else {
                          formattedResult += `:\n\n`
                        }
                        
                        console.log(`[v0] ✅ FALLBACK: Starting loop with filesToShow=${filesToShow}`)
                        for (let i = 0; i < filesToShow; i++) {
                          const file = result[i]
                          // CRITICAL: Calculate fileNumber as a number, then convert to string
                          const fileNumberNum = i + 1
                          const fileNumberStr = String(fileNumberNum)
                          console.log(`[v0] FALLBACK: Processing file ${fileNumberNum}/${filesToShow}: ${file?.name || 'Unknown'} (i=${i}, fileNumberNum=${fileNumberNum})`)
                          // Build the line with explicit string concatenation
                          const lineStart = fileNumberStr + '. '
                          const lineContent = '**' + (file?.name || 'Untitled') + '**'
                          const fullLine = lineStart + lineContent + '\n'
                          formattedResult += fullLine
                          console.log(`[v0] FALLBACK: Added line: "${fullLine.trim()}"`)
                          if (file?.mimeType) {
                            const fileType = file.mimeType.replace('application/vnd.google-apps.', '').replace('application/', '').split('/').pop() || 'file'
                            formattedResult += `   Type: ${fileType}\n`
                          }
                          if (file?.modifiedTime) {
                            formattedResult += `   Last modified: ${new Date(file.modifiedTime).toLocaleDateString()}\n`
                          }
                          if (file?.size) {
                            const sizeMB = (file.size / (1024 * 1024)).toFixed(2)
                            formattedResult += `   Size: ${sizeMB} MB\n`
                          }
                          formattedResult += '\n'
                        }
                        
                        if (!wantsAll && totalFiles > filesToShow && filesToShow < totalFiles) {
                          formattedResult += `\n... and ${totalFiles - filesToShow} more file${totalFiles - filesToShow !== 1 ? 's' : ''}.\n`
                        }
                      } else {
                        // Not files, but still an array - maybe it's files we just couldn't detect
                        // If requestedCount is set, try to use it anyway
                        console.log('[v0] ⚠️ Result is array but does not look like files, but user requested count:', requestedCount)
                        if (requestedCount && requestedCount > 0 && result.length > 0) {
                          console.log('[v0] ⚠️ FORCING: Treating as files because user requested specific count')
                          const totalFiles = result.length
                          const wantsAll = wantsAllKeyword || (requestedCount >= totalFiles)
                          const filesToShow = wantsAll ? totalFiles : Math.min(requestedCount, totalFiles)
                          
                          formattedResult = `[DEBUG FORCED: requestedCount=${requestedCount}, filesToShow=${filesToShow}]\n\n`
                          formattedResult += `I found ${totalFiles} file${totalFiles !== 1 ? 's' : ''} in your Google Drive`
                          if (requestedCount > 0 && requestedCount < totalFiles) {
                            formattedResult += `. Showing the ${requestedCount} most recent:\n\n`
                          } else {
                            formattedResult += `:\n\n`
                          }
                          
                          for (let i = 0; i < filesToShow; i++) {
                            const item = result[i]
                            // CRITICAL: Calculate fileNumber as a number, then convert to string
                            const fileNumberNum = i + 1
                            const fileNumberStr = String(fileNumberNum)
                            console.log(`[v0] FORCED: Processing file ${fileNumberNum}/${filesToShow}: ${item?.name || item?.title || 'Unknown'} (i=${i}, fileNumberNum=${fileNumberNum})`)
                            // Build the line with explicit string concatenation
                            const lineStart = fileNumberStr + '. '
                            const lineContent = '**' + (item?.name || item?.title || 'Untitled') + '**'
                            const fullLine = lineStart + lineContent + '\n'
                            formattedResult += fullLine
                            console.log(`[v0] FORCED: Added line: "${fullLine.trim()}"`)
                            if (item?.mimeType) {
                              const fileType = item.mimeType.replace('application/vnd.google-apps.', '').replace('application/', '').split('/').pop() || 'file'
                              formattedResult += `   Type: ${fileType}\n`
                            }
                            formattedResult += '\n'
                          }
                          
                          if (!wantsAll && totalFiles > filesToShow) {
                            formattedResult += `\n... and ${totalFiles - filesToShow} more file${totalFiles - filesToShow !== 1 ? 's' : ''}.\n`
                          }
                        } else {
                          // Not files, use generic formatter
                          console.log('[v0] ⚠️ Result does not appear to be files, using generic formatter')
                          console.log('[v0] ⚠️ Result type:', typeof result, 'isArray:', Array.isArray(result))
                          if (result && typeof result === 'object') {
                            console.log('[v0] ⚠️ Result keys:', Object.keys(result))
                          }
                          formattedResult = formatJsonToHumanReadable(result, 0, requestedCount, wantsAllKeyword)
                        }
                      }
                  } else {
                      // Convert JSON to human-readable format (but respect count if requested)
                      console.log('[v0] Result is not an array, using generic formatter')
                      formattedResult = formatJsonToHumanReadable(result, 0, requestedCount, wantsAllKeyword)
                    }
                  }
                  
                  controller.enqueue(encoder.encode(formattedResult))
                } catch (error: any) {
                  const errorText = `\n**Error:** ${error.message}\n`
                  controller.enqueue(encoder.encode(errorText))
                  console.error('[v0] ❌ Tool execution failed:', error)
                }
              }
            }
            
            controller.close()
          } catch (error) {
            console.error('[v0] Stream error:', error)
            controller.error(error)
          }
        },
      })

      const totalTime = Date.now() - startTime
      console.log(`[v0] 🚀 Streaming response started (total: ${totalTime}ms)`)

      // Sanitize header values to prevent ByteString errors
      const sourcesHeader = searchSources.length > 0 
        ? JSON.stringify(searchSources).replace(/[^\x00-\x7F]/g, '') 
        : ''

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Transfer-Encoding': 'chunked',
          ...(sourcesHeader && { 'X-Search-Sources': sourcesHeader }),
        },
      })
    } catch (portkeyError: any) {
      console.error('[v0] Portkey error:', portkeyError)
      return new Response(
        JSON.stringify({ 
          error: 'Portkey API error',
          message: portkeyError.message || 'Unknown error',
          details: portkeyError.error || {},
          hint: 'Your virtual key may be invalid or expired. Please verify at https://app.portkey.ai/virtual-keys'
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )
    }
  } catch (error) {
    console.error("[v0] Chat API error:", error)
    return new Response(
      JSON.stringify({
        error: "Failed to process chat request",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
