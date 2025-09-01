import OpenAI from "openai";
import { Contact, User } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_KEY || "default-api-key",
});

export interface AISuggestionInput {
  person: {
    fullName: string;
    tags: string[];
    likes: string;
    importanceReason: string;
    birthday?: string;
  };
  context: {
    reason: string;
    recent: string;
    timezone: string;
  };
  userPrefs: {
    tone: 'friendly' | 'professional';
    length: 'short' | 'medium';
  };
}

export interface AISuggestionOutput {
  whyNow: string;
  topics: string[];
  draftMessage: string;
}

export async function generateAISuggestions(
  contact: Contact,
  user: User,
  context: {
    reason?: string;
    lastContactDays?: number;
  } = {}
): Promise<AISuggestionOutput> {
  const input: AISuggestionInput = {
    person: {
      fullName: contact.fullName,
      tags: contact.tags || [],
      likes: contact.likes || "",
      importanceReason: contact.importanceReason || "",
      birthday: contact.birthday ? (contact.birthday instanceof Date ? contact.birthday.toISOString() : contact.birthday) : undefined,
    },
    context: {
      reason: context.reason || contact.importanceReason || "Stay connected",
      recent: context.lastContactDays ? `No recent interactions in ${context.lastContactDays} days` : "No recent interaction data",
      timezone: user.timezone || "America/Los_Angeles",
    },
    userPrefs: {
      tone: user.aiTone || 'friendly',
      length: user.aiLength || 'short',
    },
  };

  const systemPrompt = `You generate brief, kind, practical outreach suggestions. Use the person's interests, relationship nature, and reason for staying in touch. Never invent facts; when info is missing, keep it generic. Provide 2–3 short topic suggestions and 1 message draft. Tone is ${input.userPrefs.tone} and length ${input.userPrefs.length}. Avoid sensitive topics unless explicitly present in input. Return your response as a JSON object with whyNow, topics (array), and draftMessage fields.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: JSON.stringify(input),
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.4,
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');

    return {
      whyNow: result.whyNow || "It's a good time to reconnect",
      topics: Array.isArray(result.topics) ? result.topics.slice(0, 3) : [
        "Quick check-in on recent developments",
        "Share an interesting article or resource",
        "Suggest a brief catch-up call",
      ],
      draftMessage: result.draftMessage || `Hi ${contact.fullName}! Hope you're doing well. Would love to catch up soon. How have things been?`,
    };
  } catch (error) {
    console.error("AI suggestion generation failed:", error);
    
    // Fallback suggestions
    return {
      whyNow: `It's been a while since you connected with ${contact.fullName}`,
      topics: [
        "Ask about their recent projects or work",
        "Share something interesting you've been working on",
        "Suggest meeting for coffee or a call",
      ],
      draftMessage: `Hi ${contact.fullName}! Hope you're doing well. I was just thinking about you and would love to catch up. How have things been on your end?`,
    };
  }
}
