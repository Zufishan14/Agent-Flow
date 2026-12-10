/**
 * EXA API Client for web search
 * https://docs.exa.ai/
 */

export interface ExaSearchResult {
  title: string
  url: string
  text?: string
  author?: string
  published_date?: string
  score?: number
}

export interface ExaSearchOptions {
  query: string
  num_results?: number
  use_autoprompt?: boolean
  category?: string
  start_crawl_date?: string
  end_crawl_date?: string
}

/**
 * Perform web search using EXA API
 */
export async function performExaSearch(
  query: string,
  numResults: number = 5
): Promise<ExaSearchResult[]> {
  const apiKey = process.env.EXA_API_KEY

  if (!apiKey) {
    throw new Error('EXA_API_KEY is not configured')
  }

  try {
    const response = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        query,
        num_results: numResults,
        use_autoprompt: true,
        contents: {
          text: {
            max_characters: 1000,
          },
        },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`EXA API error: ${response.status} ${errorText}`)
    }

    const data = await response.json()

    // EXA API returns results in data.results array
    return (data.results || []).map((result: any) => ({
      title: result.title || 'Untitled',
      url: result.url,
      text: result.text || result.text_snippet || '',
      author: result.author,
      published_date: result.published_date,
      score: result.score,
    }))
  } catch (error) {
    console.error('EXA search error:', error)
    throw error
  }
}

/**
 * Get content from a URL using EXA API
 */
export async function getExaContent(url: string): Promise<string> {
  const apiKey = process.env.EXA_API_KEY

  if (!apiKey) {
    throw new Error('EXA_API_KEY is not configured')
  }

  try {
    const response = await fetch('https://api.exa.ai/contents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        urls: [url],
        text: {
          max_characters: 2000,
        },
      }),
    })

    if (!response.ok) {
      throw new Error(`EXA content fetch error: ${response.status}`)
    }

    const data = await response.json()
    return data.results?.[0]?.text || ''
  } catch (error) {
    console.error('EXA content fetch error:', error)
    throw error
  }
}

/**
 * Perform comprehensive research (multiple searches with content)
 */
export async function performExaDeepResearch(
  query: string,
  numResults: number = 10
): Promise<{ summary: string; results: ExaSearchResult[] }> {
  try {
    // Perform initial search
    const searchResults = await performExaSearch(query, numResults)

    // Get content for top results
    const enrichedResults = await Promise.all(
      searchResults.slice(0, 5).map(async (result) => {
        try {
          const content = await getExaContent(result.url)
          return {
            ...result,
            text: content || result.text,
          }
        } catch (error) {
          console.error(`Failed to fetch content for ${result.url}:`, error)
          return result
        }
      })
    )

    // Create summary
    const summary = enrichedResults
      .map((r, i) => `${i + 1}. ${r.title}: ${r.text?.substring(0, 200)}...`)
      .join('\n\n')

    return {
      summary,
      results: enrichedResults,
    }
  } catch (error) {
    console.error('EXA deep research error:', error)
    throw error
  }
}

