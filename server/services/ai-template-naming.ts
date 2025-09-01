import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ReminderData {
  contactPattern?: any;
  categories: string[];
  customNotes?: string;
  templateType: 'fast' | 'advanced';
  notifyEmail: boolean;
  notifySms: boolean;
}

export async function generateTemplateName(reminderData: ReminderData): Promise<string> {
  try {
    if (!process.env.OPENAI_API_KEY) {
      // Fallback if no API key
      return generateFallbackName(reminderData);
    }

    const prompt = `Generate a concise, descriptive name for a reminder template based on the following information:

Template Type: ${reminderData.templateType}
Categories: ${reminderData.categories.join(', ')}
Custom Notes: ${reminderData.customNotes || 'None'}
Notification Methods: ${[
  reminderData.notifyEmail ? 'Email' : null,
  reminderData.notifySms ? 'SMS' : null
].filter(Boolean).join(', ')}

Generate a short, clear template name (max 50 characters) that captures the essence of this reminder template. Examples:
- "Prospect Follow-up (Email)"
- "Birthday Reminders"
- "Quarterly Check-in"
- "Client Update + News"

Return only the template name, nothing else.`;

    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that generates concise, descriptive names for reminder templates. Focus on the main purpose and keep it professional and clear.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 50,
      temperature: 0.7,
    });

    const generatedName = response.choices[0]?.message?.content?.trim();
    
    if (generatedName && generatedName.length > 0) {
      // Ensure it's within our length limit
      return generatedName.length > 50 ? generatedName.substring(0, 47) + '...' : generatedName;
    }

    return generateFallbackName(reminderData);
  } catch (error) {
    console.error('Error generating AI template name:', error);
    return generateFallbackName(reminderData);
  }
}

function generateFallbackName(reminderData: ReminderData): string {
  // Generate a fallback name based on categories and type
  if (reminderData.categories.length === 0) {
    return `${reminderData.templateType.charAt(0).toUpperCase() + reminderData.templateType.slice(1)} Template`;
  }

  const primaryCategory = reminderData.categories[0];
  const notificationSuffix = reminderData.notifyEmail && reminderData.notifySms 
    ? ' (Email + SMS)' 
    : reminderData.notifySms 
      ? ' (SMS)' 
      : ' (Email)';

  let baseName = primaryCategory;
  if (reminderData.categories.length > 1) {
    baseName += ` + ${reminderData.categories.length - 1} more`;
  }

  const fullName = baseName + notificationSuffix;
  return fullName.length > 50 ? fullName.substring(0, 47) + '...' : fullName;
}