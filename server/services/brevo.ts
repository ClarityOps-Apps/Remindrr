/**
 * Brevo API Service - Email Delivery Integration
 * Handles sending emails through Brevo's Transactional Email API
 */

interface BrevoEmailParams {
  to: string;
  toName: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  contactId?: string;
}

interface BrevoSendResponse {
  messageId: string;
  success: boolean;
  error?: string;
}

/**
 * Send transactional email via Brevo API
 */
export async function sendBrevoEmail(params: BrevoEmailParams): Promise<BrevoSendResponse> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderName = process.env.BREVO_SENDER_NAME || 'ClarityOps';
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'noreply@clarityops.co';

  if (!apiKey) {
    console.error('[Brevo] BREVO_API_KEY not configured');
    return {
      messageId: '',
      success: false,
      error: 'BREVO_API_KEY not configured',
    };
  }

  try {
    console.log(`[Brevo] Sending email to ${params.to} - Subject: ${params.subject}`);

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: [
          {
            email: params.to,
            name: params.toName,
          },
        ],
        subject: params.subject,
        htmlContent: params.htmlContent,
        textContent: params.textContent,
        tags: ['content-scout', 'automated-outreach'],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('[Brevo] Email send failed:', {
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      });

      return {
        messageId: '',
        success: false,
        error: `Brevo API error: ${response.status} - ${JSON.stringify(errorData)}`,
      };
    }

    const data = await response.json();
    console.log('[Brevo] ✅ Email sent successfully:', data);

    return {
      messageId: data.messageId || '',
      success: true,
    };
  } catch (error) {
    console.error('[Brevo] Unexpected error sending email:', error);
    return {
      messageId: '',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Find or create contact in Brevo
 */
export async function findOrCreateBrevoContact(email: string, name: string): Promise<{ contactId?: string; error?: string }> {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    return { error: 'BREVO_API_KEY not configured' };
  }

  try {
    // Try to get existing contact
    const getResponse = await fetch(`https://api.brevo.com/v3/contacts/${encodeURIComponent(email)}`, {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
      },
    });

    if (getResponse.ok) {
      const contactData = await getResponse.json();
      console.log(`[Brevo] Found existing contact: ${email}`);
      return { contactId: contactData.id?.toString() };
    }

    // Contact doesn't exist, create it
    console.log(`[Brevo] Creating new contact: ${email}`);
    const createResponse = await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        email,
        attributes: {
          FIRSTNAME: name.split(' ')[0] || name,
          LASTNAME: name.split(' ').slice(1).join(' ') || '',
        },
        updateEnabled: true,
      }),
    });

    if (createResponse.ok) {
      const newContact = await createResponse.json();
      console.log(`[Brevo] ✅ Contact created: ${email}`);
      return { contactId: newContact.id?.toString() };
    } else {
      const errorData = await createResponse.json().catch(() => ({}));
      console.error('[Brevo] Failed to create contact:', errorData);
      return { error: `Failed to create contact: ${JSON.stringify(errorData)}` };
    }
  } catch (error) {
    console.error('[Brevo] Error managing contact:', error);
    return { error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Sanitize HTML content to prevent XSS and ensure safe email rendering
 */
export function sanitizeEmailHtml(html: string): string {
  // Basic sanitization - remove script tags and dangerous attributes
  let sanitized = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/on\w+\s*=\s*[^\s>]*/gi, '');

  return sanitized;
}

/**
 * Rate limiter for Brevo API calls
 * Brevo allows 300 emails/minute on free tier, 600/minute on paid
 */
class BrevoRateLimiter {
  private queue: Array<() => Promise<any>> = [];
  private processing = false;
  private callsInWindow = 0;
  private windowStart = Date.now();
  private readonly maxCallsPerMinute = 250; // Conservative limit

  async add<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await fn();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });

      if (!this.processing) {
        this.processQueue();
      }
    });
  }

  private async processQueue() {
    this.processing = true;

    while (this.queue.length > 0) {
      // Reset window if 60 seconds have passed
      if (Date.now() - this.windowStart > 60000) {
        this.callsInWindow = 0;
        this.windowStart = Date.now();
      }

      // Wait if we've hit the rate limit
      if (this.callsInWindow >= this.maxCallsPerMinute) {
        const waitTime = 60000 - (Date.now() - this.windowStart);
        if (waitTime > 0) {
          console.log(`[Brevo] Rate limit reached, waiting ${Math.ceil(waitTime / 1000)}s...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
        this.callsInWindow = 0;
        this.windowStart = Date.now();
      }

      const fn = this.queue.shift();
      if (fn) {
        this.callsInWindow++;
        await fn();
      }
    }

    this.processing = false;
  }
}

export const brevoRateLimiter = new BrevoRateLimiter();
