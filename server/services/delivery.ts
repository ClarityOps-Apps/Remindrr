/**
 * Message Delivery Service
 * Processes approved message drafts and sends them via Brevo
 */

import { storage } from '../storage';
import { sendBrevoEmail, findOrCreateBrevoContact, sanitizeEmailHtml, brevoRateLimiter } from './brevo';

interface DeliveryResult {
  success: boolean;
  messageId?: string;
  error?: string;
  deliveryId?: string;
}

/**
 * Calculate optimal send time (9 AM next business day in recipient timezone)
 * For MVP, defaults to 9 AM next business day in server timezone
 */
function calculateOptimalSendTime(): Date {
  const now = new Date();
  let sendTime = new Date(now);
  
  // Set to 9 AM
  sendTime.setHours(9, 0, 0, 0);
  
  // If it's already past 9 AM today, schedule for tomorrow
  if (now.getHours() >= 9) {
    sendTime.setDate(sendTime.getDate() + 1);
  }
  
  // Skip weekends
  const dayOfWeek = sendTime.getDay();
  if (dayOfWeek === 0) { // Sunday -> Monday
    sendTime.setDate(sendTime.getDate() + 1);
  } else if (dayOfWeek === 6) { // Saturday -> Monday
    sendTime.setDate(sendTime.getDate() + 2);
  }
  
  return sendTime;
}

/**
 * Process a single approved message draft for delivery
 */
export async function processApprovedDraft(draftId: string): Promise<DeliveryResult> {
  try {
    console.log(`[Delivery] Processing approved draft: ${draftId}`);

    // Get draft with contact details
    const draft = await storage.getMessageDraftById(draftId);
    
    if (!draft) {
      console.error(`[Delivery] Draft not found: ${draftId}`);
      return { success: false, error: 'Draft not found' };
    }

    if (draft.status !== 'approved') {
      console.error(`[Delivery] Draft not approved: ${draftId}, status: ${draft.status}`);
      return { success: false, error: `Draft status is ${draft.status}, not approved` };
    }

    const contact = draft.contact;
    
    if (!contact.email) {
      console.error(`[Delivery] Contact has no email: ${contact.id}`);
      
      // Log delivery error
      await storage.createDeliveryError({
        messageDraftId: draftId,
        contactId: contact.id,
        errorType: 'missing_email',
        errorMessage: 'Contact has no email address',
        attemptNumber: 1,
      });
      
      return { success: false, error: 'Contact has no email address' };
    }

    // Check if already delivered
    const existingDeliveries = await storage.getDeliveriesByDraft(draftId);
    if (existingDeliveries.length > 0) {
      console.log(`[Delivery] Draft already delivered: ${draftId}`);
      return { 
        success: false, 
        error: 'Draft already delivered',
        deliveryId: existingDeliveries[0].id,
      };
    }

    // Find or create contact in Brevo
    const brevoContact = await findOrCreateBrevoContact(contact.email, contact.fullName);
    
    if (brevoContact.error) {
      console.error(`[Delivery] Failed to sync contact to Brevo: ${brevoContact.error}`);
      
      await storage.createDeliveryError({
        messageDraftId: draftId,
        contactId: contact.id,
        errorType: 'brevo_contact_sync_failed',
        errorMessage: brevoContact.error,
        attemptNumber: 1,
      });
      
      return { success: false, error: `Brevo contact sync failed: ${brevoContact.error}` };
    }

    // Choose a subject line (use first one by default)
    const subject = draft.subjectLine1 || 'Content Scout: Sharing an article';

    // Validate email draft exists
    if (!draft.emailDraft) {
      console.error(`[Delivery] Draft has no email content: ${draftId}`);
      
      await storage.createDeliveryError({
        messageDraftId: draftId,
        contactId: contact.id,
        errorType: 'missing_email_content',
        errorMessage: 'Draft has no email content',
        attemptNumber: 1,
      });
      
      return { success: false, error: 'Draft has no email content' };
    }

    // Sanitize email content
    const sanitizedHtml = sanitizeEmailHtml(draft.emailDraft);

    // Send email via Brevo with rate limiting
    const sendResult = await brevoRateLimiter.add(async () => {
      return await sendBrevoEmail({
        to: contact.email as string,
        toName: contact.fullName,
        subject,
        htmlContent: sanitizedHtml,
        textContent: draft.emailDraft || undefined, // Plain text fallback
        contactId: brevoContact.contactId,
      });
    });

    if (!sendResult.success) {
      console.error(`[Delivery] Brevo send failed for draft ${draftId}:`, sendResult.error);
      
      await storage.createDeliveryError({
        messageDraftId: draftId,
        contactId: contact.id,
        errorType: 'brevo_send_failed',
        errorMessage: sendResult.error || 'Unknown Brevo error',
        attemptNumber: 1,
      });
      
      return { success: false, error: sendResult.error };
    }

    // Calculate scheduled/sent time
    const scheduledTime = calculateOptimalSendTime();
    const sentTime = new Date(); // Email sent immediately in this implementation

    // Create delivery record
    const delivery = await storage.createContentDelivery({
      messageDraftId: draftId,
      contactId: contact.id,
      channel: 'email',
      status: 'sent',
      scheduledFor: scheduledTime,
      sentAt: sentTime,
      externalId: sendResult.messageId,
      metadata: {
        brevoContactId: brevoContact.contactId,
        subject,
        sentVia: 'brevo_transactional_api',
      },
    });

    // Log engagement event (send)
    await storage.createEngagementLog({
      contactId: contact.id,
      deliveryId: delivery.id,
      eventType: 'sent',
      metadata: {
        channel: 'email',
        brevoMessageId: sendResult.messageId,
      },
    });

    console.log(`[Delivery] ✅ Successfully delivered draft ${draftId} to ${contact.email}`);

    return {
      success: true,
      messageId: sendResult.messageId,
      deliveryId: delivery.id,
    };

  } catch (error) {
    console.error(`[Delivery] Unexpected error processing draft ${draftId}:`, error);
    
    try {
      const draft = await storage.getMessageDraftById(draftId);
      if (draft) {
        await storage.createDeliveryError({
          messageDraftId: draftId,
          contactId: draft.contactId,
          errorType: 'unexpected_error',
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
          attemptNumber: 1,
        });
      }
    } catch (logError) {
      console.error(`[Delivery] Failed to log error:`, logError);
    }
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Process all approved drafts that haven't been delivered yet
 */
export async function processAllApprovedDrafts(): Promise<{
  processed: number;
  successful: number;
  failed: number;
  errors: Array<{ draftId: string; error: string }>;
}> {
  console.log('[Delivery] Starting batch processing of approved drafts...');

  const approvedDrafts = await storage.getMessageDrafts('approved');
  
  let processed = 0;
  let successful = 0;
  let failed = 0;
  const errors: Array<{ draftId: string; error: string }> = [];

  for (const draft of approvedDrafts) {
    // Check if already delivered
    const existingDeliveries = await storage.getDeliveriesByDraft(draft.id);
    if (existingDeliveries.length > 0) {
      console.log(`[Delivery] Skipping already delivered draft: ${draft.id}`);
      continue;
    }

    processed++;
    const result = await processApprovedDraft(draft.id);
    
    if (result.success) {
      successful++;
    } else {
      failed++;
      errors.push({
        draftId: draft.id,
        error: result.error || 'Unknown error',
      });
    }

    // Small delay between sends to be respectful to Brevo API
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  console.log(`[Delivery] Batch processing complete: ${processed} processed, ${successful} successful, ${failed} failed`);

  return {
    processed,
    successful,
    failed,
    errors,
  };
}
