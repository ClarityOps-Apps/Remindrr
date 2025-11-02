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
          // Preserve original AI-generated content for audit trail
          originalEmailDraft: messageDraft.emailBody,
          originalSmsDraft: messageDraft.smsBody,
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

interface EdgeCaseFlags {
  missingCompany: boolean;
  missingDomain: boolean;
  shortInsights: boolean;
  ambiguousContent: boolean;
}

/**
 * Detect edge cases in contact and content data
 */
function detectEdgeCases(contact: any, evaluation: any, suggestion: any): EdgeCaseFlags {
  return {
    missingCompany: !contact.company || contact.company.trim().length === 0,
    missingDomain: !contact.domain || contact.domain.trim().length === 0,
    shortInsights: !evaluation.insightSummary || evaluation.insightSummary.length < 50,
    ambiguousContent: !suggestion.summary || suggestion.summary.length < 30,
  };
}

/**
 * Build context-aware prompt based on available data
 */
function buildMessagePrompt(
  contact: any,
  evaluation: any,
  suggestion: any,
  edgeCases: EdgeCaseFlags
): string {
  // Build prospect context with fallbacks
  const prospectName = contact.fullName || "there";
  const companyContext = edgeCases.missingCompany 
    ? "their team" 
    : contact.company;
  const industryContext = edgeCases.missingDomain 
    ? "the industry" 
    : contact.domain;

  // Build edge case warnings for AI
  const edgeCaseWarnings = [];
  if (edgeCases.missingCompany) {
    edgeCaseWarnings.push("⚠️ Company name is missing - avoid mentioning specific company");
  }
  if (edgeCases.missingDomain) {
    edgeCaseWarnings.push("⚠️ Industry/domain is unclear - keep industry references generic");
  }
  if (edgeCases.shortInsights) {
    edgeCaseWarnings.push("⚠️ Limited insight data - focus more on article title and relevance");
  }
  if (edgeCases.ambiguousContent) {
    edgeCaseWarnings.push("⚠️ Article summary is brief - work with what you have, don't hallucinate details");
  }

  const edgeCaseSection = edgeCaseWarnings.length > 0
    ? `\n\nEDGE CASE WARNINGS:\n${edgeCaseWarnings.join('\n')}\n`
    : '';

  return `You are texting a friend about an article you just read that made you think of them.

CONTEXT:
- Recipient: ${prospectName}
- Their company/team: ${companyContext}
- Their industry: ${industryContext}

ARTICLE YOU'RE SHARING:
- Title: ${suggestion.title}
- URL: ${suggestion.url}
- Key Insights: ${evaluation.insightSummary}
- Why It Matters: ${evaluation.strategicValueExplanation}${edgeCaseSection}

CRITICAL RULES:
1. **WORD LIMITS ARE MANDATORY:**
   - Email: EXACTLY 50-90 words (count every word)
   - SMS: EXACTLY 25-40 words (count every word)
   
2. **TONE: Like texting a peer friend**
   - Write like you're DMing someone you respect
   - Casual but not unprofessional
   - NO corporate speak, NO buzzwords
   - Use contractions (I'm, you're, it's)
   - Sound human, not like a marketing email

3. **FOCUS: Why this matters, not what it says**
   - DON'T summarize the article
   - DO explain why you thought of them when you read it
   - DO highlight one specific thing that caught your eye
   - Make them curious, don't give away the whole story

4. **STRUCTURE:**
   - Email: Quick greeting → Why you thought of them → One hook from the article → Casual CTA
   - SMS: Just the hook + link, super casual

5. **EDGE CASE HANDLING:**
   - If company name is missing, use generic language ("your team")
   - If insights are thin, focus on article relevance, don't fabricate
   - If unsure about tone, err on the side of being slightly MORE casual

6. **TONE CONFIDENCE:**
   - Rate your confidence (1-5) that this message sounds like a real friend texting, not a salesperson
   - If confidence < 4, flag needs_review: true

EXAMPLES OF GOOD TONE:
❌ BAD: "I came across this insightful piece about fleet optimization and thought it might be relevant to your work at FleetOps AI."
✅ GOOD: "Saw this piece on AI routing that made me think of what you're building at FleetOps. The 15% fuel savings stat was wild."

❌ BAD: "I wanted to reach out to share..."
✅ GOOD: "Hey, thought you'd find this interesting..."

Return this EXACT JSON structure:
{
  "emailBody": "50-90 word email here",
  "smsBody": "25-40 word SMS here", 
  "subjectLine1": "First subject line",
  "subjectLine2": "Second subject line",
  "subjectLine3": "Third subject line",
  "toneConfidence": <number 1-5>,
  "needsReview": <boolean>,
  "wordCount": {
    "email": <actual word count>,
    "sms": <actual word count>
  },
  "edgeCaseNotes": "Any concerns or limitations due to missing data"
}`;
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
  toneConfidence?: number;
  needsReview?: boolean;
  wordCount?: { email: number; sms: number };
  edgeCaseNotes?: string;
}> {
  // Detect edge cases
  const edgeCases = detectEdgeCases(contact, evaluation, suggestion);
  
  // Build context-aware prompt
  const prompt = buildMessagePrompt(contact, evaluation, suggestion, edgeCases);

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are a friend sharing cool articles with peers. Write like a real human texting, not a marketer. Count words carefully. Return only valid JSON.",
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.9, // Higher temperature for more natural, varied language
    max_tokens: 1000,
    response_format: { type: "json_object" },
  });

  const responseText = completion.choices[0].message.content || "{}";
  const result = JSON.parse(responseText);

  // Log edge case detection
  if (edgeCases.missingCompany || edgeCases.missingDomain || edgeCases.shortInsights || edgeCases.ambiguousContent) {
    console.warn(`[Message Gen] ⚠️  Edge cases detected:`, {
      missingCompany: edgeCases.missingCompany,
      missingDomain: edgeCases.missingDomain,
      shortInsights: edgeCases.shortInsights,
      ambiguousContent: edgeCases.ambiguousContent,
    });
  }

  // Log tone confidence warnings
  if (result.needsReview || (result.toneConfidence && result.toneConfidence < 4)) {
    console.warn(
      `[Message Gen] ⚠️  Low tone confidence (${result.toneConfidence}/5) - flagged for manual review`
    );
  }

  // Log word count validation
  if (result.wordCount) {
    if (result.wordCount.email < 50 || result.wordCount.email > 90) {
      console.warn(
        `[Message Gen] ⚠️  Email word count out of range: ${result.wordCount.email} (target: 50-90)`
      );
    }
    if (result.wordCount.sms < 25 || result.wordCount.sms > 40) {
      console.warn(
        `[Message Gen] ⚠️  SMS word count out of range: ${result.wordCount.sms} (target: 25-40)`
      );
    }
  }

  return {
    emailBody: result.emailBody || "Email draft unavailable",
    smsBody: result.smsBody || "SMS draft unavailable",
    subjectLines: [
      result.subjectLine1 || "Thought you'd find this interesting",
      result.subjectLine2 || "Quick thought for you",
      result.subjectLine3 || "Saw this and thought of you",
    ],
    toneConfidence: result.toneConfidence,
    needsReview: result.needsReview,
    wordCount: result.wordCount,
    edgeCaseNotes: result.edgeCaseNotes,
  };
}
