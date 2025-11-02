import OpenAI from "openai";
import { storage } from "../storage";
import { InsertMessageDraft } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Generates message drafts from evaluated content
 * @param contactId - The contact ID
 * @param evaluatedContentIds - Array of evaluated content IDs
 * @returns Number of message drafts created
 */
export async function generateMessageDrafts(
  contactId: string,
  evaluatedContentIds: string[]
): Promise<{ draftsCreated: number; error?: string }> {
  try {
    if (evaluatedContentIds.length === 0) {
      return { draftsCreated: 0 };
    }

    // Get contact details
    const contact = await storage.getContactById(contactId);
    if (!contact) {
      throw new Error("Contact not found");
    }

    // Get evaluated content
    const evaluatedContent = await storage.getEvaluatedContentByIds(evaluatedContentIds);
    
    if (evaluatedContent.length === 0) {
      return { draftsCreated: 0 };
    }

    console.log(`[Message Gen] Generating drafts for ${evaluatedContent.length} evaluated articles`);

    const drafts: InsertMessageDraft[] = [];

    for (const evaluation of evaluatedContent) {
      try {
        // Get the original content suggestion
        const suggestion = await storage.getContentSuggestionById(evaluation.contentId);
        if (!suggestion) continue;

        // Generate message using OpenAI
        const messageDraft = await generateMessage(contact, evaluation, suggestion);
        
        drafts.push({
          evaluatedContentId: evaluation.id,
          contactId,
          emailDraft: messageDraft.emailBody,
          smsDraft: messageDraft.smsBody,
          subjectLine1: messageDraft.subjectLines[0],
          subjectLine2: messageDraft.subjectLines[1],
          subjectLine3: messageDraft.subjectLines[2],
          status: "draft",
        });
      } catch (error) {
        console.error(`[Message Gen] Failed to generate draft for evaluation ${evaluation.id}:`, error);
      }
    }

    // Insert message drafts
    const inserted = await storage.createMessageDrafts(drafts);

    console.log(`[Message Gen] ✅ Created ${inserted.length} message drafts`);

    return {
      draftsCreated: inserted.length,
    };
  } catch (error) {
    console.error("[Message Gen] Error:", error);
    return {
      draftsCreated: 0,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Uses OpenAI to generate personalized outreach messages
 */
async function generateMessage(
  contact: any,
  evaluation: any,
  suggestion: any
): Promise<{
  emailBody: string;
  smsBody: string;
  subjectLines: [string, string, string];
}> {
  const prompt = `You are writing a personalized B2B outreach message.

PROSPECT:
- Name: ${contact.fullName}
- Company: ${contact.company || 'their company'}
- Industry: ${contact.domain || 'their industry'}

ARTICLE TO SHARE:
- Title: ${suggestion.title}
- URL: ${suggestion.url}
- Key Insights: ${evaluation.insightSummary}
- Why It Matters: ${evaluation.strategicValueExplanation}

TASK:
Write a warm, value-first outreach message that:
1. Leads with generosity (sharing valuable insights, not asking for anything)
2. Demonstrates you understand their business/challenges
3. Keeps it brief and conversational
4. Makes them curious to learn more from the article
5. Includes a soft call-to-action (e.g., "curious what you think" or "happy to discuss")

Generate:
1. EMAIL (150-200 words max) - conversational, professional tone
2. SMS (160 characters max) - ultra-brief version for text outreach
3. THREE subject line options - curious, intriguing, benefit-focused

Return JSON format:
{
  "emailBody": "Full email body text here",
  "smsBody": "Brief SMS version here",
  "subjectLine1": "First subject line option",
  "subjectLine2": "Second subject line option",
  "subjectLine3": "Third subject line option"
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are an expert B2B copywriter specializing in warm outreach. Return only valid JSON.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.8,
    max_tokens: 800,
    response_format: { type: "json_object" },
  });

  const responseText = completion.choices[0].message.content || "{}";
  const result = JSON.parse(responseText);

  return {
    emailBody: result.emailBody || "Email draft unavailable",
    smsBody: result.smsBody || "SMS draft unavailable",
    subjectLines: [
      result.subjectLine1 || "Thought you'd find this interesting",
      result.subjectLine2 || "Quick thought for you",
      result.subjectLine3 || "Saw this and thought of you",
    ],
  };
}
