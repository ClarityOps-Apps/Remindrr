import { storage } from "../storage";
import { InsertContentSuggestion } from "@shared/schema";

const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const TAVILY_API_URL = "https://api.tavily.com/search";

interface TavilySearchResult {
  title: string;
  url: string;
  content: string;
  score: number;
  published_date?: string;
}

interface TavilyResponse {
  results: TavilySearchResult[];
  query: string;
  response_time: number;
}

/**
 * Research agent that finds relevant articles for a prospect
 * @param prospectId - The ID of the prospect/contact
 * @param domain - The domain/industry to research
 * @returns Number of articles added to ContentSuggestions
 */
export async function researchProspect(
  prospectId: string,
  domain: string
): Promise<{ articlesAdded: number; error?: string }> {
  try {
    if (!TAVILY_API_KEY) {
      throw new Error("TAVILY_API_KEY not configured");
    }

    // Construct search query optimized for finding relevant business/industry articles
    const searchQuery = `${domain} latest news trends insights 2025`;

    console.log(`[Research Agent] Starting research for prospect ${prospectId}`);
    console.log(`[Research Agent] Search query: ${searchQuery}`);

    // Call Tavily API
    const response = await fetch(TAVILY_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${TAVILY_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: searchQuery,
        search_depth: "basic",
        max_results: 7,
        include_answer: false,
        include_raw_content: false,
        include_domains: [],
        exclude_domains: [],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Tavily API error: ${response.status} - ${errorText}`);
    }

    const data: TavilyResponse = await response.json();
    
    if (!data.results || data.results.length === 0) {
      console.log(`[Research Agent] No results found for query: ${searchQuery}`);
      return { articlesAdded: 0 };
    }

    console.log(`[Research Agent] Found ${data.results.length} results`);

    // Transform Tavily results into ContentSuggestions
    const suggestions: InsertContentSuggestion[] = data.results.map((result) => {
      // Calculate relevance score (1-5) based on Tavily's score (0-1)
      const relevanceScore = Math.max(1, Math.min(5, Math.ceil(result.score * 5)));
      
      // Extract summary from content (first 200 chars)
      const summary = result.content
        ? result.content.substring(0, 200).trim() + (result.content.length > 200 ? "..." : "")
        : "No summary available";

      // Parse date if available
      let sourceDate: Date | null = null;
      if (result.published_date) {
        try {
          sourceDate = new Date(result.published_date);
        } catch (e) {
          console.warn(`Failed to parse date: ${result.published_date}`);
        }
      }

      return {
        contactId: prospectId,
        title: result.title,
        url: result.url,
        summary,
        relevanceScore,
        sourceDate,
      };
    });

    // Insert into ContentSuggestions table
    const insertedSuggestions = await storage.createContentSuggestions(suggestions);

    console.log(
      `[Research Agent] ✅ [${prospectId}] → ${insertedSuggestions.length} records added to ContentSuggestions`
    );

    return {
      articlesAdded: insertedSuggestions.length,
    };
  } catch (error) {
    console.error("[Research Agent] Error:", error);
    return {
      articlesAdded: 0,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Get research status for a prospect
 */
export async function getResearchStatus(prospectId: string) {
  const suggestions = await storage.getContentSuggestions(prospectId);
  return {
    totalArticles: suggestions.length,
    lastResearchedAt: suggestions.length > 0 
      ? suggestions[0].createdAt 
      : null,
  };
}
