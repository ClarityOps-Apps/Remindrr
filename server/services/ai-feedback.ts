import OpenAI from 'openai';
import { storage } from '../storage';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface MessagePerformanceInsights {
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  specificSuggestions: {
    subjectLine?: string;
    tone?: string;
    contentStructure?: string;
    callToAction?: string;
  };
}

export async function generatePerformanceInsights(
  messageDraftId: string
): Promise<MessagePerformanceInsights> {
  console.log(`[AIFeedback] Generating insights for message draft ${messageDraftId}`);
  
  try {
    // Fetch message draft details
    const draft = await storage.getMessageDraftById(messageDraftId);
    if (!draft) {
      throw new Error(`Message draft ${messageDraftId} not found`);
    }

    // Fetch all analytics for this message across all deliveries
    const deliveries = await storage.getContentDeliveriesByDraft(messageDraftId);
    
    if (deliveries.length === 0) {
      console.log(`[AIFeedback] No deliveries found for message ${messageDraftId}`);
      return {
        overallScore: 0,
        strengths: [],
        weaknesses: ['No delivery data available yet'],
        recommendations: ['Wait for message to be sent and tracked before analyzing performance'],
        specificSuggestions: {},
      };
    }

    // Aggregate analytics across all deliveries
    const analyticsData = await Promise.all(
      deliveries.map(d => storage.getMessageAnalyticsByDeliveryId(d.id))
    );
    
    const validAnalytics = analyticsData.filter(a => a !== undefined);
    
    if (validAnalytics.length === 0) {
      console.log(`[AIFeedback] No analytics data found for message ${messageDraftId}`);
      return {
        overallScore: 0,
        strengths: [],
        weaknesses: ['Analytics not yet available'],
        recommendations: ['Wait for engagement tracking to populate'],
        specificSuggestions: {},
      };
    }

    // Calculate aggregate metrics
    const totalDelivered = validAnalytics.filter(a => a.delivered).length;
    const totalOpened = validAnalytics.filter(a => a.opened).length;
    const totalClicked = validAnalytics.filter(a => a.clicked).length;
    const totalReplied = validAnalytics.filter(a => a.replied).length;
    const totalBounced = validAnalytics.filter(a => a.bounced).length;
    const totalUnsubscribed = validAnalytics.filter(a => a.unsubscribed).length;

    const openRate = totalDelivered > 0 ? (totalOpened / totalDelivered) * 100 : 0;
    const clickRate = totalOpened > 0 ? (totalClicked / totalOpened) * 100 : 0;
    const replyRate = totalDelivered > 0 ? (totalReplied / totalDelivered) * 100 : 0;
    const bounceRate = totalDelivered > 0 ? (totalBounced / totalDelivered) * 100 : 0;
    const unsubscribeRate = totalDelivered > 0 ? (totalUnsubscribed / totalDelivered) * 100 : 0;

    // Build context for AI analysis
    const performanceContext = `
Message Performance Analysis:
- Total Sent: ${deliveries.length}
- Total Delivered: ${totalDelivered}
- Open Rate: ${openRate.toFixed(1)}%
- Click Rate: ${clickRate.toFixed(1)}%
- Reply Rate: ${replyRate.toFixed(1)}%
- Bounce Rate: ${bounceRate.toFixed(1)}%
- Unsubscribe Rate: ${unsubscribeRate.toFixed(1)}%

Message Content:
- Subject Lines: ${[draft.subjectLine1, draft.subjectLine2, draft.subjectLine3].filter(Boolean).join(' | ')}
- Email Draft: ${draft.emailDraft || 'N/A'}
- SMS Draft: ${draft.smsDraft || 'N/A'}

Industry Benchmarks (B2B Cold Email):
- Average Open Rate: 20-25%
- Average Click Rate: 2-5%
- Average Reply Rate: 1-3%
- Acceptable Bounce Rate: <2%
- Acceptable Unsubscribe Rate: <0.5%
    `.trim();

    console.log(`[AIFeedback] Sending performance context to OpenAI for analysis`);

    // Use OpenAI to generate insights
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        {
          role: 'system',
          content: `You are an expert B2B email marketing analyst specializing in cold outreach optimization. 
Analyze message performance metrics and provide actionable insights to improve engagement rates.
Focus on subject lines, tone, content structure, and calls-to-action.
Be specific, direct, and data-driven in your recommendations.
Return your analysis as a JSON object with this structure:
{
  "overallScore": <number 0-100>,
  "strengths": [<string array of what's working well>],
  "weaknesses": [<string array of areas for improvement>],
  "recommendations": [<string array of specific actions to take>],
  "specificSuggestions": {
    "subjectLine": "<optional: suggested subject line improvements>",
    "tone": "<optional: tone adjustment recommendations>",
    "contentStructure": "<optional: structure improvements>",
    "callToAction": "<optional: CTA improvements>"
  }
}`
        },
        {
          role: 'user',
          content: performanceContext
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const insights = JSON.parse(response.choices[0].message.content || '{}');
    console.log(`[AIFeedback] Generated insights:`, insights);

    return insights;
    
  } catch (error) {
    console.error('[AIFeedback] Error generating insights:', error);
    throw error;
  }
}

export async function updateMessageWithInsights(messageDraftId: string): Promise<void> {
  console.log(`[AIFeedback] Updating message ${messageDraftId} with AI insights`);
  
  try {
    const insights = await generatePerformanceInsights(messageDraftId);
    
    // Get all deliveries for this message
    const deliveries = await storage.getContentDeliveriesByDraft(messageDraftId);
    
    // Update analytics for each delivery with the insights
    for (const delivery of deliveries) {
      const analytics = await storage.getMessageAnalyticsByDeliveryId(delivery.id);
      if (analytics) {
        await storage.updateMessageAnalytics(analytics.id, {
          aiRecommendations: JSON.stringify(insights),
          performanceScore: insights.overallScore,
        });
      }
    }
    
    console.log(`[AIFeedback] Updated ${deliveries.length} deliveries with insights`);
    
  } catch (error) {
    console.error('[AIFeedback] Error updating message with insights:', error);
    throw error;
  }
}

export async function getTopPerformingMessages(limit: number = 10): Promise<any[]> {
  // This would query analytics to find messages with highest performance scores
  // For now, returning empty array as placeholder
  console.log(`[AIFeedback] Getting top ${limit} performing messages`);
  return [];
}

export async function getUnderperformingMessages(limit: number = 10): Promise<any[]> {
  // This would query analytics to find messages with lowest performance scores
  // For now, returning empty array as placeholder
  console.log(`[AIFeedback] Getting ${limit} underperforming messages`);
  return [];
}
