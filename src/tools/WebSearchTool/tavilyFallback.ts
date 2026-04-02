/**
 * @fileoverview Tavily-based web search fallback for non-Anthropic providers.
 *
 * When using OpenRouter/OpenAI provider, the Anthropic server-side
 * web_search_20250305 tool is unavailable. This module provides a
 * Tavily API fallback that produces compatible output.
 *
 * Requires TAVILY_API_KEY in environment and AGENT_ENABLE_WEB_SEARCH=1.
 */

export interface TavilySearchResult {
  title: string
  url: string
  content: string
  score: number
}

export interface TavilyResponse {
  answer?: string
  results: TavilySearchResult[]
  query: string
}

/**
 * Check if Tavily fallback is available and enabled.
 */
export function isTavilyAvailable(): boolean {
  return !!(process.env['TAVILY_API_KEY'] && process.env['AGENT_ENABLE_WEB_SEARCH'] === '1')
}

/**
 * Perform a web search using the Tavily API.
 */
export async function searchWithTavily(
  query: string,
  options: {
    searchDepth?: 'basic' | 'advanced'
    maxResults?: number
    signal?: AbortSignal
  } = {},
): Promise<TavilyResponse> {
  const apiKey = process.env['TAVILY_API_KEY']
  if (!apiKey) {
    throw new Error('TAVILY_API_KEY is not set')
  }

  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: options.searchDepth ?? 'basic',
      max_results: options.maxResults ?? 8,
      include_answer: true,
    }),
    signal: options.signal,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Tavily API error (${response.status}): ${errorText}`)
  }

  const data = await response.json() as {
    answer?: string
    results: TavilySearchResult[]
    query: string
  }

  return {
    answer: data.answer,
    results: data.results ?? [],
    query: data.query ?? query,
  }
}

/**
 * Format Tavily results into a string compatible with OpenClaude's
 * web search output format.
 */
export function formatTavilyResults(response: TavilyResponse): string {
  const parts: string[] = []

  if (response.answer) {
    parts.push(response.answer)
    parts.push('')
  }

  for (const result of response.results) {
    parts.push(`### ${result.title}`)
    parts.push(`URL: ${result.url}`)
    parts.push(result.content)
    parts.push('')
  }

  return parts.join('\n')
}
