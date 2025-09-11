import { TransactionalEmailsApi, TransactionalEmailsApiApiKeys } from '@getbrevo/brevo';
import { User, Contact, ReminderOccurrence } from "@shared/schema";
import { AISuggestionOutput } from "./ai";

// Brevo service setup
const brevoApiKey = process.env.BREVO_API_KEY || "default-brevo-key";
const transactionalEmailsApi = new TransactionalEmailsApi();
transactionalEmailsApi.setApiKey(TransactionalEmailsApiApiKeys.apiKey, brevoApiKey);

export async function sendEmailReminder(
  user: User,
  contact: Contact,
  occurrence: ReminderOccurrence,
  suggestions: AISuggestionOutput,
  shortLink?: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (!user.email) {
    return { success: false, error: "User email not found" };
  }

  const firstName = contact.fullName.split(' ')[0];
  const subject = `Remindrr™: It's time to reach out to ${firstName}`;
  
  const htmlBody = `
    <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #2563eb; margin-bottom: 20px;">Time to reach out!</h2>
      
      <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
        <h3 style="margin: 0 0 10px 0; color: #334155;">${contact.fullName}</h3>
        <p style="margin: 0; color: #64748b;">${contact.relationshipNature || 'Contact'}</p>
      </div>
      
      <div style="margin-bottom: 20px;">
        <h4 style="color: #334155; margin-bottom: 10px;">Why reach out now?</h4>
        <p style="color: #64748b; line-height: 1.5;">${suggestions.whyNow}</p>
      </div>
      
      <div style="margin-bottom: 20px;">
        <h4 style="color: #334155; margin-bottom: 10px;">Conversation topics:</h4>
        <ul style="color: #64748b; line-height: 1.6;">
          ${suggestions.topics.map(topic => `<li>${topic}</li>`).join('')}
        </ul>
      </div>
      
      <div style="background: #f1f5f9; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
        <h4 style="color: #334155; margin: 0 0 10px 0;">Draft message:</h4>
        <div style="background: white; padding: 15px; border-radius: 6px; color: #334155; line-height: 1.5;">
          ${suggestions.draftMessage.replace(/\n/g, '<br>')}
        </div>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${shortLink || '#'}" 
           style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; margin-right: 10px;">
          View Details
        </a>
        <a href="${shortLink || '#'}" 
           style="background: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500;">
          Mark as Done
        </a>
      </div>
      
      <div style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
        <p style="color: #94a3b8; font-size: 14px;">
          You're receiving this Remindrr™ for this contact because you scheduled it in your account. Need to make changes or updates, simply login <a href="https://remindrr.clarityops.co/login" style="color: #94a3b8;">here</a>.<br>
          <a href="https://remindrr.clarityops.co/login" style="color: #94a3b8;">Manage Account Preferences</a>
        </p>
      </div>
    </div>
  `;

  const textBody = `
Remindrr™: It's time to reach out to ${firstName}!

${suggestions.whyNow}

Topics to discuss:
${suggestions.topics.map(topic => `• ${topic}`).join('\n')}

Draft message:
${suggestions.draftMessage}

View more details: ${shortLink || 'ReachBack Dashboard'}
  `;

  try {
    console.log('🔵 Attempting to send email to:', user.email);
    console.log('🔵 Using API key:', brevoApiKey ? `${brevoApiKey.substring(0, 8)}...` : 'MISSING');
    console.log('🔵 Subject:', subject);
    
    const emailPayload = {
      to: [{ email: user.email, name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User' }],
      subject,
      textContent: textBody,
      htmlContent: htmlBody,
      sender: { 
        email: process.env.FROM_EMAIL || 'remindrr@clarityops.co',
        name: 'Remindrr'
      }
    };
    
    console.log('🔵 Email payload:', JSON.stringify(emailPayload, null, 2));
    
    const response = await transactionalEmailsApi.sendTransacEmail(emailPayload);
    
    console.log('🟢 Brevo API response status:', response.response?.statusCode);
    console.log('🟢 Brevo API response body:', JSON.stringify(response.body, null, 2));
    console.log('🟢 Full response object:', JSON.stringify(response, null, 2));

    return {
      success: true,
      messageId: response.body?.messageId,
    };
  } catch (error: any) {
    console.error('🔴 Email sending failed - Full error:', error);
    console.error('🔴 Error message:', error.message);
    console.error('🔴 Error stack:', error.stack);
    return {
      success: false,
      error: error.message || 'Failed to send email',
    };
  }
}

// Helper function to format phone number to E.164 format
function formatPhoneForBrevo(phoneNumber: string): string {
  // Remove all non-digit characters except the leading +
  let cleaned = phoneNumber.replace(/[^\d+]/g, '');
  
  // Ensure it starts with +
  if (!cleaned.startsWith('+')) {
    // If it starts with 00, replace with +
    if (cleaned.startsWith('00')) {
      cleaned = '+' + cleaned.substring(2);
    } else {
      // Assume US number if no country code
      cleaned = '+1' + cleaned;
    }
  }
  
  return cleaned;
}

export async function sendSmsReminder(
  user: User,
  contact: Contact,
  occurrence: ReminderOccurrence,
  suggestions: AISuggestionOutput,
  shortLink?: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  // For SMS, we need user's phone number
  const userPhone = user.phoneNumber;
  if (!userPhone) {
    return { success: false, error: "User phone number not configured" };
  }

  // Format phone number for Brevo (clean E.164 format)
  const formattedPhone = formatPhoneForBrevo(userPhone);
  console.log(`📞 Formatting phone: ${userPhone} → ${formattedPhone}`);

  const firstName = contact.fullName.split(' ')[0];
  const message = `Friendly Remindrr:\n\nReach out to ${firstName}. Idea: ${suggestions.topics[0]}. ${shortLink || 'Check Remindrr for details.'}`;
  
  console.log(`📱 SMS message content: ${message}`);

  try {
    // Use Brevo SMS API via fetch
    const response = await fetch('https://api.brevo.com/v3/transactionalSMS/send', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': brevoApiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: "Remindrr",
        recipient: formattedPhone,
        content: message,
        type: "marketing"
      })
    });

    const result = await response.json();
    
    if (response.ok) {
      return {
        success: true,
        messageId: result.reference,
      };
    } else {
      throw new Error(result.message || 'SMS sending failed');
    }
  } catch (error: any) {
    console.error('SMS sending failed:', error);
    return {
      success: false,
      error: error.message || 'Failed to send SMS',
    };
  }
}

export function isInQuietHours(dateTime: Date, userTimezone: string): boolean {
  try {
    const userTime = new Date(dateTime.toLocaleString("en-US", { timeZone: userTimezone }));
    const hour = userTime.getHours();
    
    // Quiet hours: 9 PM (21:00) to 7 AM (07:00)
    return hour >= 21 || hour < 7;
  } catch (error) {
    console.error('Error checking quiet hours:', error);
    return false; // If timezone parsing fails, don't enforce quiet hours
  }
}

export function getNextAllowedTime(dateTime: Date, userTimezone: string): Date {
  if (!isInQuietHours(dateTime, userTimezone)) {
    return dateTime;
  }

  try {
    const nextMorning = new Date(dateTime);
    nextMorning.setHours(7, 0, 0, 0);
    
    // If we're already past 7 AM today, schedule for 7 AM tomorrow
    if (dateTime.getHours() >= 7) {
      nextMorning.setDate(nextMorning.getDate() + 1);
    }
    
    return nextMorning;
  } catch (error) {
    console.error('Error calculating next allowed time:', error);
    return dateTime;
  }
}
