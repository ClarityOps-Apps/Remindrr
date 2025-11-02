import OpenAI from "openai";
import { storage } from "../storage";
import { InsertEvaluatedContent } from "@shared/schema";
import { validateAndSanitizeUrl } from "./url-validator";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Evaluates content suggestions and creates evaluated content records
 * @param contactId - The contact ID
 * @param suggestionIds - Array of content suggestion IDs to evaluate
 * @returns Number of evaluated content records created
 */
export async function evaluateContentForContact(
  contactId: string,
  suggestionIds: string[]
): Promise<{ evaluatedCount: number; error?: string }> {
  try {
    if (suggestionIds.length === 0) {
      return { evaluatedCount: 0 };
    }

    // Get contact details
    const contact = await storage.getContactById(contactId);
    if (!contact) {
      throw new Error("Contact not found");
    }

    // Get suggestions
    const suggestions = await storage.getContentSuggestions(contactId);
    const selectedSuggestions = suggestions.filter(s => suggestionIds.includes(s.id));

    if (selectedSuggestions.length === 0) {
      return { evaluatedCount: 0 };
    }

    console.log(`[Evaluation] Processing ${selectedSuggestions.length} articles for ${contact.fullName}`);

    const evaluatedRecords: InsertEvaluatedContent[] = [];
    let skippedDueToInvalidUrl = 0;

    for (const suggestion of selectedSuggestions) {
      try {
        // Safety check: Validate URL before processing
        const urlValidation = await validateAndSanitizeUrl(suggestion.url);
        if (!urlValidation.isValid) {
          console.warn(
            `[Evaluation] ⚠️  Skipping article with invalid URL: ${suggestion.url} - ${urlValidation.error}`
          );
          skippedDueToInvalidUrl++;
          continue;
        }

        // Use OpenAI to evaluate the article
        const evaluation = await evaluateArticle(contact, suggestion);
        
        evaluatedRecords.push({
          contactId,
          contentId: suggestion.id,
          insightSummary: evaluation.insightSummary,
          strategicValueExplanation: evaluation.strategicValue,
          generosityScore: evaluation.generosityScore,
          readyForMessaging: evaluation.generosityScore >= 3,
        });
      } catch (error) {
        console.error(`[Evaluation] Failed to evaluate suggestion ${suggestion.id}:`, error);
      }
    }

    if (skippedDueToInvalidUrl > 0) {
      console.log(`[Evaluation] ⚠️  Skipped ${skippedDueToInvalidUrl} article(s) due to invalid URLs`);
    }

    // Insert evaluated content
    const inserted = await storage.createEvaluatedContent(evaluatedRecords);

    console.log(`[Evaluation] ✅ Created ${inserted.length} evaluated content records`);

    return {
      evaluatedCount: inserted.length,
    };
  } catch (error) {
    console.error("[Evaluation] Error:", error);
    return {
      evaluatedCount: 0,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Uses OpenAI to evaluate a single article for strategic value
 */
async function evaluateArticle(
  contact: any,
  suggestion: any
): Promise<{
  insightSummary: string;
  strategicValue: string;
  generosityScore: number;
}> {
  const prompt = `You are evaluating a business article for outreach to a prospect.

PROSPECT DETAILS:
- Name: ${contact.fullName}
- Company: ${contact.company || 'Unknown'}
- Industry/Domain: ${contact.domain || 'Unknown'}

ARTICLE:
- Title: ${suggestion.title}
- Summary: ${suggestion.summary}
- URL: ${suggestion.url}

TASK:
1. Extract 2-3 key insights from this article that would be valuable to this prospect
2. Explain why this article is strategically relevant to their business/industry
3. Rate the "generosity score" (1-5) - how valuable is sharing this article as a conversation starter?
   - 5: Extremely valuable, highly relevant to their business challenges
   - 4: Very relevant, provides actionable insights
   - 3: Moderately useful, industry-related
   - 2: Tangentially related
   - 1: Not very relevant

Return your response in this exact JSON format:
{
  "insightSummary": "Brief 2-3 sentence summary of key insights",
  "strategicValue": "1-2 sentence explanation of why this matters to their business",
  "generosityScore": <number 1-5>
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are a business development expert evaluating content for B2B outreach. Return only valid JSON.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_tokens: 500,
    response_format: { type: "json_object" },
  });

  const responseText = completion.choices[0].message.content || "{}";
  const result = JSON.parse(responseText);

  return {
    insightSummary: result.insightSummary || "No insights available",
    strategicValue: result.strategicValue || "Strategic value not determined",
    generosityScore: Math.max(1, Math.min(5, result.generosityScore || 3)),
  };
}
