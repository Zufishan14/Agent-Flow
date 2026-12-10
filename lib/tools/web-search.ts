export interface SearchResult {
  domain: string
  title: string
  snippet: string
  url: string
  favicon?: string
}

export async function performWebSearch(query: string): Promise<SearchResult[]> {
  try {
    // Use EXA API for web search
    const exaApiKey = process.env.EXA_API_KEY

    if (!exaApiKey) {
      throw new Error("EXA_API_KEY not configured")
    }

    const { performExaSearch } = await import('@/lib/exa/client')
    const results = await performExaSearch(query, 5)
    
    return results.map((result) => ({
      domain: new URL(result.url).hostname,
      title: result.title,
      snippet: result.text || '',
      url: result.url,
      favicon: `https://www.google.com/s2/favicons?domain=${new URL(result.url).hostname}&sz=32`,
    }))
  } catch (error) {
    console.error("[v0] Web search error:", error)
    throw error
  }
}
