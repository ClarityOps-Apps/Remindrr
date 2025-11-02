import { Queue, Worker, Job } from 'bullmq';
import { storage } from '../storage';
import { generateAISuggestions } from './ai';
import { sendEmailReminder, sendSmsReminder, isInQuietHours, getNextAllowedTime } from './notifications';
import { ReminderOccurrence, Reminder, Contact, User } from '@shared/schema';

const REDIS_URL = process.env.REDIS_URL;
let redisConnection: any = null;

// Only create Redis connection if REDIS_URL is provided
if (REDIS_URL) {
  try {
    redisConnection = {
      host: REDIS_URL.includes('://') ? new URL(REDIS_URL).hostname : REDIS_URL.split(':')[0],
      port: REDIS_URL.includes('://') ? new URL(REDIS_URL).port ? parseInt(new URL(REDIS_URL).port) : 6379 : parseInt(REDIS_URL.split(':')[1] || '6379'),
    };
  } catch (error) {
    console.warn('Failed to parse Redis URL, job queue disabled:', error);
    redisConnection = null;
  }
}

// Create queues only if Redis is available
export const reminderQueue = redisConnection ? new Queue('reminders', {
  connection: redisConnection,
}) : null;

export const csvImportQueue = redisConnection ? new Queue('csvImport', {
  connection: redisConnection,
}) : null;

export const contentDeliveryQueue = redisConnection ? new Queue('contentDelivery', {
  connection: redisConnection,
}) : null;

// Job types
interface GenerateOccurrencesJobData {
  reminderId: string;
}

interface SendNotificationJobData {
  occurrenceId: string;
}

interface CSVImportJobData {
  userId: string;
  csvData: Array<{
    name: string;
    company?: string;
    domain?: string;
    linkedin_url?: string;
    website?: string;
  }>;
}

interface ContentDeliveryJobData {
  messageDraftId: string;
}

interface ApprovedMessagesDispatcherJobData {
  // Empty - this job scans for approved messages
}

// Generate occurrences for a reminder
export async function scheduleOccurrenceGeneration(reminderId: string) {
  if (!reminderQueue) {
    console.warn('Job queue not available, skipping occurrence generation');
    return;
  }
  await reminderQueue.add('generate_occurrences', { reminderId }, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  });
}

// Schedule notification dispatch
export async function scheduleNotificationDispatch() {
  if (!reminderQueue) {
    console.warn('Job queue not available, skipping notification dispatch');
    return;
  }
  await reminderQueue.add('due_dispatcher', {}, {
    repeat: { cron: '* * * * *' }, // Every minute
    attempts: 1,
  });
}

// Schedule CSV import
export async function scheduleCSVImport(userId: string, csvData: CSVImportJobData['csvData']) {
  if (!csvImportQueue) {
    console.warn('CSV import queue not available, processing synchronously');
    return await handleCSVImport({ userId, csvData });
  }
  
  const job = await csvImportQueue.add('csv_import', { userId, csvData }, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  });
  
  return job.id;
}

// Schedule content delivery for an approved message draft
export async function scheduleContentDelivery(messageDraftId: string) {
  if (!contentDeliveryQueue) {
    console.warn('Content delivery queue not available, processing synchronously');
    return await handleContentDelivery({ messageDraftId });
  }
  
  const job = await contentDeliveryQueue.add('content_delivery', { messageDraftId }, {
    attempts: 5, // Email delivery gets more retries
    backoff: {
      type: 'exponential',
      delay: 5000, // Longer delay between retries
    },
  });
  
  return job.id;
}

// Schedule approved messages dispatcher
export async function scheduleApprovedMessagesDispatch() {
  if (!contentDeliveryQueue) {
    console.warn('Content delivery queue not available, skipping approved messages dispatch');
    return;
  }
  
  await contentDeliveryQueue.add('approved_messages_dispatcher', {}, {
    repeat: { cron: '*/5 * * * *' }, // Every 5 minutes
    attempts: 1,
  });
}

// Generate reminder occurrences based on schedule
export async function generateOccurrences(reminder: Reminder): Promise<void> {
  const occurrences: Omit<ReminderOccurrence, 'id' | 'createdAt' | 'updatedAt'>[] = [];
  const now = new Date();
  const maxFutureDate = new Date();
  maxFutureDate.setFullYear(maxFutureDate.getFullYear() + 1); // 1 year ahead cap

  if (reminder.scheduleType === 'specific' && reminder.specificAt) {
    if (reminder.specificAt > now) {
      occurrences.push({
        reminderId: reminder.id,
        dueAt: reminder.specificAt,
        state: 'pending',
        lastError: null,
      });
    }
  } else if (reminder.scheduleType === 'cadence' && reminder.cadenceEveryValue && reminder.cadenceEveryUnit) {
    const { cadenceEveryValue, cadenceEveryUnit, cadenceTotalRepeats } = reminder;
    const totalRepeats = cadenceTotalRepeats || 12; // Default to 12 if not specified
    
    let currentDate = new Date();
    currentDate.setHours(9, 0, 0, 0); // Default to 9 AM
    
    for (let i = 0; i < totalRepeats; i++) {
      if (currentDate > maxFutureDate) break;
      
      if (currentDate > now) {
        occurrences.push({
          reminderId: reminder.id,
          dueAt: new Date(currentDate),
          state: 'pending',
          lastError: null,
        });
      }
      
      // Calculate next occurrence
      switch (cadenceEveryUnit) {
        case 'days':
          currentDate.setDate(currentDate.getDate() + cadenceEveryValue);
          break;
        case 'weeks':
          currentDate.setDate(currentDate.getDate() + (cadenceEveryValue * 7));
          break;
        case 'months':
          currentDate.setMonth(currentDate.getMonth() + cadenceEveryValue);
          break;
      }
    }
  }

  if (occurrences.length > 0) {
    await storage.createOccurrences(occurrences);
  }
}

// Worker to process jobs (only if Redis is available)
const reminderWorker = redisConnection ? new Worker('reminders', async (job: Job) => {
  switch (job.name) {
    case 'generate_occurrences':
      await handleGenerateOccurrences(job.data as GenerateOccurrencesJobData);
      break;
    
    case 'due_dispatcher':
      await handleDueDispatcher();
      break;
    
    case 'send_notification':
      await handleSendNotification(job.data as SendNotificationJobData);
      break;
  }
}, {
  connection: redisConnection,
}) : null;

async function handleGenerateOccurrences(data: GenerateOccurrencesJobData) {
  try {
    const reminder = await storage.getReminder(data.reminderId, ''); // We need userId here, this is a limitation
    if (!reminder) {
      throw new Error(`Reminder ${data.reminderId} not found`);
    }
    
    await generateOccurrences(reminder);
  } catch (error) {
    console.error('Failed to generate occurrences:', error);
    throw error;
  }
}

export async function handleDueDispatcher() {
  try {
    const fiveMinutesFromNow = new Date();
    fiveMinutesFromNow.setMinutes(fiveMinutesFromNow.getMinutes() + 5);
    
    console.log(`Looking for occurrences due before: ${fiveMinutesFromNow.toISOString()}`);
    const pendingOccurrences = await storage.getPendingOccurrences(fiveMinutesFromNow);
    console.log(`Found ${pendingOccurrences.length} pending occurrences`);
    
    for (const occurrence of pendingOccurrences) {
      console.log(`Processing occurrence ${occurrence.id} due at ${occurrence.dueAt}`);
      const { user } = occurrence.reminder;
      
      // Check quiet hours
      console.log(`Checking quiet hours for ${occurrence.dueAt} in timezone ${user.timezone}`);
      const quietHours = isInQuietHours(occurrence.dueAt, user.timezone || 'America/Los_Angeles');
      console.log(`Quiet hours result: ${quietHours}`);
      if (quietHours) {
        console.log(`Occurrence ${occurrence.id} is in quiet hours, skipping`);
        const nextAllowedTime = getNextAllowedTime(occurrence.dueAt, user.timezone || 'America/Los_Angeles');
        
        // Update the occurrence to be due at the next allowed time
        await storage.updateOccurrenceState(occurrence.id, 'pending');
        // Note: In a real implementation, you'd want to update the dueAt time as well
        continue;
      }
      
      console.log(`Occurrence ${occurrence.id} not in quiet hours, proceeding with notification`);
      
      // Queue notification (only if queue is available)
      if (reminderQueue) {
        console.log(`Using queue for occurrence ${occurrence.id}`);
        await reminderQueue.add('send_notification', { occurrenceId: occurrence.id }, {
          attempts: 5,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
        });
        await storage.updateOccurrenceState(occurrence.id, 'queued');
      } else {
        // Fallback: process notification immediately when no queue
        console.log(`Processing notification immediately for occurrence ${occurrence.id}`);
        await handleSendNotification({ occurrenceId: occurrence.id });
      }
    }
  } catch (error) {
    console.error('Due dispatcher failed:', error);
    throw error;
  }
}

async function handleSendNotification(data: SendNotificationJobData) {
  try {
    // Get occurrence with full details
    const occurrences = await storage.getPendingOccurrences(new Date(Date.now() + 24 * 60 * 60 * 1000)); // Get occurrences within 24 hours
    const occurrence = occurrences.find(o => o.id === data.occurrenceId);
    
    if (!occurrence) {
      throw new Error(`Occurrence ${data.occurrenceId} not found`);
    }
    
    const { reminder } = occurrence;
    const { contact, user } = reminder;
    
    // Generate AI suggestions
    const suggestions = await generateAISuggestions(contact, user, {
      reason: reminder.reasonOverride || contact.importanceReason,
    });
    
    // Create short link (placeholder implementation)
    const shortLink = `${process.env.BASE_URL || 'https://reachback.app'}/contact/${contact.id}`;
    
    const deliveryPromises = [];
    
    // Send email if enabled
    if (reminder.notifyEmail && user.defaultNotifyEmail) {
      const emailResult = sendEmailReminder(user, contact, occurrence, suggestions, shortLink);
      deliveryPromises.push(
        emailResult.then(result => ({
          channel: 'email' as const,
          result,
        }))
      );
    }
    
    // Send SMS if enabled
    if (reminder.notifySms && user.defaultNotifySms) {
      const smsResult = sendSmsReminder(user, contact, occurrence, suggestions, shortLink);
      deliveryPromises.push(
        smsResult.then(result => ({
          channel: 'sms' as const,
          result,
        }))
      );
    }
    
    const results = await Promise.all(deliveryPromises);
    let hasSuccess = false;
    
    // Record delivery results
    for (const { channel, result } of results) {
      await storage.createDelivery({
        occurrenceId: occurrence.id,
        channel,
        sentAt: new Date(),
        status: result.success ? 'success' : 'failed',
        providerMessageId: result.messageId || null,
      });
      
      if (result.success) {
        hasSuccess = true;
      }
    }
    
    // Update occurrence state
    if (hasSuccess) {
      await storage.updateOccurrenceState(occurrence.id, 'sent');
    } else {
      await storage.updateOccurrenceState(occurrence.id, 'failed', 'All delivery attempts failed');
    }
    
    // Log interaction
    await storage.createInteraction({
      userId: user.id,
      contactId: contact.id,
      reminderId: reminder.id,
      type: 'reminder_sent',
      note: `Reminder sent via ${results.map(r => r.channel).join(', ')}`,
      at: new Date(),
    });
    
  } catch (error) {
    console.error('Send notification failed:', error);
    await storage.updateOccurrenceState(data.occurrenceId, 'failed', error.message);
    throw error;
  }
}

async function handleCSVImport(data: CSVImportJobData) {
  try {
    console.log(`Starting CSV import for user ${data.userId} with ${data.csvData.length} rows`);
    
    // Validate and transform the CSV data
    const contactsToImport = data.csvData.map(row => {
      // Basic validation
      if (!row.name || row.name.trim() === '') {
        throw new Error('Name is required for all contacts');
      }
      
      return {
        fullName: row.name.trim(),
        company: row.company?.trim() || null,
        domain: row.domain?.trim() || null,
        linkedinUrl: row.linkedin_url?.trim() || null,
        website: row.website?.trim() || null,
        contactSource: 'content_scout' as const,
      };
    });
    
    // Use bulk import with deduplication
    const result = await storage.bulkImportContacts(data.userId, contactsToImport);
    
    console.log(`CSV import completed: ${result.added} added, ${result.skipped} skipped, ${result.errors.length} errors`);
    
    return result;
  } catch (error) {
    console.error('CSV import failed:', error);
    throw error;
  }
}

// Content Scout Delivery Handlers
async function handleContentDelivery(data: ContentDeliveryJobData) {
  try {
    console.log(`[ContentDelivery] Processing delivery for draft ${data.messageDraftId}`);
    
    const { deliverApprovedMessage } = await import('./delivery');
    const result = await deliverApprovedMessage(data.messageDraftId);
    
    if (!result.success) {
      throw new Error(result.error || 'Delivery failed');
    }
    
    console.log(`[ContentDelivery] Successfully delivered draft ${data.messageDraftId}, delivery ID: ${result.deliveryId}`);
    return result;
  } catch (error) {
    console.error(`[ContentDelivery] Failed to deliver draft ${data.messageDraftId}:`, error);
    throw error;
  }
}

async function handleApprovedMessagesDispatcher() {
  try {
    console.log('[ContentDelivery] Starting approved messages dispatcher');
    
    // Find all approved message drafts that haven't been delivered yet
    const approvedDrafts = await storage.getApprovedMessageDrafts();
    console.log(`[ContentDelivery] Found ${approvedDrafts.length} approved drafts to process`);
    
    for (const draft of approvedDrafts) {
      // Check if this draft has already been delivered
      const existingDeliveries = await storage.getContentDeliveriesByDraft(draft.id);
      const alreadyDelivered = existingDeliveries.some(d => d.status === 'sent' || d.status === 'delivered');
      
      if (alreadyDelivered) {
        console.log(`[ContentDelivery] Draft ${draft.id} already delivered, skipping`);
        continue;
      }
      
      // Queue for delivery
      console.log(`[ContentDelivery] Queueing draft ${draft.id} for delivery`);
      await scheduleContentDelivery(draft.id);
    }
    
    console.log('[ContentDelivery] Approved messages dispatcher completed');
  } catch (error) {
    console.error('[ContentDelivery] Approved messages dispatcher failed:', error);
    throw error;
  }
}

// Worker for CSV import (only if Redis is available)
const csvImportWorker = redisConnection ? new Worker('csvImport', async (job: Job) => {
  const result = await handleCSVImport(job.data as CSVImportJobData);
  return result;
}, {
  connection: redisConnection,
}) : null;

// CSV import worker error handling
if (csvImportWorker) {
  csvImportWorker.on('failed', (job, err) => {
    console.error(`CSV import job ${job?.id} failed:`, err);
  });

  csvImportWorker.on('completed', (job, result) => {
    console.log(`CSV import job ${job.id} completed:`, result);
  });
}

// Worker for Content Delivery (only if Redis is available)
const contentDeliveryWorker = redisConnection ? new Worker('contentDelivery', async (job: Job) => {
  switch (job.name) {
    case 'content_delivery':
      return await handleContentDelivery(job.data as ContentDeliveryJobData);
    
    case 'approved_messages_dispatcher':
      await handleApprovedMessagesDispatcher();
      break;
  }
}, {
  connection: redisConnection,
}) : null;

// Content delivery worker error handling
if (contentDeliveryWorker) {
  contentDeliveryWorker.on('failed', (job, err) => {
    console.error(`[ContentDelivery] Job ${job?.id} failed:`, err);
  });

  contentDeliveryWorker.on('completed', (job, result) => {
    console.log(`[ContentDelivery] Job ${job?.id} completed:`, result);
  });
}

// Error handling (only if worker exists)
if (reminderWorker) {
  reminderWorker.on('failed', (job, err) => {
    console.error(`Job ${job?.id} failed:`, err);
  });

  reminderWorker.on('completed', (job) => {
    console.log(`Job ${job.id} completed`);
  });
}

export { reminderWorker, csvImportWorker, contentDeliveryWorker };
