import { MailService } from '@sendgrid/mail';
import twilio from 'twilio';
import { User, Contact, ReminderOccurrence } from "@shared/schema";
import { AISuggestionOutput } from "./ai";

// Email service setup
const sendGridApiKey = process.env.SENDGRID_API_KEY || process.env.SENDGRID_KEY || "default-sendgrid-key";
const mailService = new MailService();
mailService.setApiKey(sendGridApiKey);

// SMS service setup - only initialize if credentials are available
const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID || process.env.TWILIO_SID;
const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || process.env.TWILIO_TOKEN;
const twilioFromNumber = process.env.TWILIO_FROM || "+1234567890";

let twilioClient: any = null;
if (twilioAccountSid && twilioAuthToken && twilioAccountSid.startsWith('AC')) {
  twilioClient = twilio(twilioAccountSid, twilioAuthToken);
}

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

  const subject = `Time to reach out to ${contact.fullName}`;
  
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
          You're receiving this because you set up a reminder in ReachBack.<br>
          <a href="#" style="color: #94a3b8;">Manage preferences</a> | 
          <a href="#" style="color: #94a3b8;">Unsubscribe</a>
        </p>
      </div>
    </div>
  `;

  const textBody = `
Time to reach out to ${contact.fullName}!

${suggestions.whyNow}

Topics to discuss:
${suggestions.topics.map(topic => `• ${topic}`).join('\n')}

Draft message:
${suggestions.draftMessage}

View more details: ${shortLink || 'ReachBack Dashboard'}
  `;

  try {
    const response = await mailService.send({
      to: user.email,
      from: process.env.FROM_EMAIL || 'noreply@reachback.app',
      subject,
      text: textBody,
      html: htmlBody,
    });

    return {
      success: true,
      messageId: response[0]?.headers?.['x-message-id'],
    };
  } catch (error: any) {
    console.error('Email sending failed:', error);
    return {
      success: false,
      error: error.message || 'Failed to send email',
    };
  }
}

export async function sendSmsReminder(
  user: User,
  contact: Contact,
  occurrence: ReminderOccurrence,
  suggestions: AISuggestionOutput,
  shortLink?: string
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (!twilioClient) {
    return { success: false, error: "SMS service not configured" };
  }

  // For SMS, we need user's phone number - this would typically be stored in user profile
  // For now, we'll skip SMS if no phone number configured
  const userPhone = (user as any).phone;
  if (!userPhone) {
    return { success: false, error: "User phone number not configured" };
  }

  const firstName = contact.fullName.split(' ')[0];
  const message = `Reminder: reach out to ${firstName}. Idea: ${suggestions.topics[0]}. ${shortLink || 'Check ReachBack for details.'}`;

  try {
    const response = await twilioClient.messages.create({
      from: twilioFromNumber,
      to: userPhone,
      body: message,
    });

    return {
      success: true,
      messageId: response.sid,
    };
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
