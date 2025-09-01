import { storage } from '../storage';
import { generateOccurrences } from './jobs';

/**
 * Manages the complete lifecycle of reminders after notifications are delivered
 * Handles one-time reminder archiving and recurring reminder next occurrence generation
 */
export async function handleReminderLifecycle(reminderId: string): Promise<void> {
  try {
    console.log(`Processing reminder lifecycle for reminder ${reminderId}`);
    
    // Get reminder details with full information
    // For system operations, we need to get reminder without user filtering
    const reminder = await storage.getReminderForSystem(reminderId);
    
    if (!reminder) {
      console.log(`Reminder ${reminderId} not found, skipping lifecycle processing`);
      return;
    }

    console.log(`Processing reminder: ${reminder.scheduleType} for contact ${reminder.contact.fullName}`);

    if (reminder.scheduleType === 'specific') {
      // One-time reminder - archive it after delivery
      await archiveCompletedOneTimeReminder(reminder);
    } else if (reminder.scheduleType === 'cadence') {
      // Recurring reminder - generate next occurrence
      await processRecurringReminder(reminder);
    }

  } catch (error) {
    console.error(`Failed to process reminder lifecycle for ${reminderId}:`, error);
    throw error;
  }
}

/**
 * Archives a one-time reminder that has been delivered
 */
async function archiveCompletedOneTimeReminder(reminder: any): Promise<void> {
  try {
    console.log(`Archiving completed one-time reminder ${reminder.id} for ${reminder.contact.fullName}`);
    
    // Check if all occurrences have been processed (sent or failed)
    const pendingOccurrences = await storage.getPendingOccurrencesByReminder(reminder.id);
    
    if (pendingOccurrences.length === 0) {
      // No pending occurrences, safe to archive
      await storage.updateReminderStatus(reminder.id, 'archived');
      
      // Log the archiving interaction
      await storage.createInteraction({
        userId: reminder.userId,
        contactId: reminder.contactId,
        reminderId: reminder.id,
        type: 'reminder_completed',
        note: `One-time reminder automatically archived after delivery`,
        at: new Date(),
      });
      
      console.log(`✅ Successfully archived one-time reminder ${reminder.id}`);
    } else {
      console.log(`⏳ Reminder ${reminder.id} still has ${pendingOccurrences.length} pending occurrences, not archiving yet`);
    }
  } catch (error) {
    console.error(`Failed to archive one-time reminder ${reminder.id}:`, error);
    throw error;
  }
}

/**
 * Processes recurring reminders by generating the next occurrence
 */
async function processRecurringReminder(reminder: any): Promise<void> {
  try {
    console.log(`Processing recurring reminder ${reminder.id} for ${reminder.contact.fullName}`);
    
    // Check if we need to generate more occurrences
    const futureOccurrences = await storage.getFutureOccurrencesByReminder(reminder.id);
    const maxOccurrences = reminder.cadenceTotalRepeats || 12;
    
    // Count total occurrences (past + future)
    const allOccurrences = await storage.getAllOccurrencesByReminder(reminder.id);
    
    if (allOccurrences.length < maxOccurrences) {
      console.log(`Generating additional occurrences for recurring reminder ${reminder.id}. Current: ${allOccurrences.length}, Max: ${maxOccurrences}`);
      
      // Generate next occurrence based on cadence
      const nextOccurrenceDate = calculateNextOccurrenceDate(reminder, allOccurrences);
      
      if (nextOccurrenceDate) {
        await storage.createOccurrences([{
          reminderId: reminder.id,
          dueAt: nextOccurrenceDate,
          state: 'pending',
          lastError: null,
        }]);
        
        console.log(`✅ Generated next occurrence for reminder ${reminder.id} at ${nextOccurrenceDate.toISOString()}`);
        
        // Log the occurrence generation
        await storage.createInteraction({
          userId: reminder.userId,
          contactId: reminder.contactId,
          reminderId: reminder.id,
          type: 'occurrence_generated',
          note: `Next occurrence scheduled for ${nextOccurrenceDate.toISOString()}`,
          at: new Date(),
        });
      }
    } else {
      console.log(`Recurring reminder ${reminder.id} has reached max occurrences (${maxOccurrences}), archiving`);
      
      // Archive reminder if it has reached max repeats
      await storage.updateReminderStatus(reminder.id, 'archived');
      
      await storage.createInteraction({
        userId: reminder.userId,
        contactId: reminder.contactId,
        reminderId: reminder.id,
        type: 'reminder_completed',
        note: `Recurring reminder completed after ${maxOccurrences} occurrences`,
        at: new Date(),
      });
    }
  } catch (error) {
    console.error(`Failed to process recurring reminder ${reminder.id}:`, error);
    throw error;
  }
}

/**
 * Calculates the next occurrence date for a recurring reminder
 */
function calculateNextOccurrenceDate(reminder: any, existingOccurrences: any[]): Date | null {
  try {
    if (!reminder.cadenceEveryValue || !reminder.cadenceEveryUnit) {
      console.log(`Reminder ${reminder.id} missing cadence configuration`);
      return null;
    }

    // Find the latest occurrence date
    const sortedOccurrences = existingOccurrences
      .map(occ => new Date(occ.dueAt))
      .sort((a, b) => b.getTime() - a.getTime());
    
    const lastOccurrenceDate = sortedOccurrences[0];
    
    if (!lastOccurrenceDate) {
      console.log(`No existing occurrences found for reminder ${reminder.id}`);
      return null;
    }

    const nextDate = new Date(lastOccurrenceDate);
    
    // Calculate next occurrence based on cadence
    switch (reminder.cadenceEveryUnit) {
      case 'days':
        nextDate.setDate(nextDate.getDate() + reminder.cadenceEveryValue);
        break;
      case 'weeks':
        nextDate.setDate(nextDate.getDate() + (reminder.cadenceEveryValue * 7));
        break;
      case 'months':
        nextDate.setMonth(nextDate.getMonth() + reminder.cadenceEveryValue);
        break;
      default:
        console.log(`Unknown cadence unit: ${reminder.cadenceEveryUnit}`);
        return null;
    }

    // Don't generate occurrences too far in the future (max 1 year)
    const maxFutureDate = new Date();
    maxFutureDate.setFullYear(maxFutureDate.getFullYear() + 1);
    
    if (nextDate > maxFutureDate) {
      console.log(`Next occurrence date ${nextDate.toISOString()} is too far in the future`);
      return null;
    }

    return nextDate;
  } catch (error) {
    console.error(`Failed to calculate next occurrence date for reminder ${reminder.id}:`, error);
    return null;
  }
}

/**
 * Handles manual completion of reminders by users
 */
export async function markReminderAsCompleted(reminderId: string, userId: string, note?: string): Promise<void> {
  try {
    console.log(`Manually marking reminder ${reminderId} as completed by user ${userId}`);
    
    // Archive the reminder
    await storage.updateReminderStatus(reminderId, 'archived');
    
    // Get reminder details to get contact ID
    const reminder = await storage.getReminderForSystem(reminderId);
    
    if (reminder) {
      // Log the manual completion
      await storage.createInteraction({
        userId,
        contactId: reminder.contactId,
        reminderId,
        type: 'reminder_completed_manually',
        note: note || 'Reminder manually marked as completed',
        at: new Date(),
      });
    }
    
    console.log(`✅ Successfully marked reminder ${reminderId} as completed`);
  } catch (error) {
    console.error(`Failed to mark reminder ${reminderId} as completed:`, error);
    throw error;
  }
}

/**
 * Processes all delivered reminders to update their lifecycle status
 */
export async function processDeliveredReminders(): Promise<void> {
  try {
    console.log('Processing lifecycle for all recently delivered reminders');
    
    // Get reminders that have been delivered but not processed
    const deliveredReminders = await storage.getRecentlyDeliveredReminders();
    
    for (const reminder of deliveredReminders) {
      await handleReminderLifecycle(reminder.id);
    }
    
    console.log(`✅ Processed lifecycle for ${deliveredReminders.length} delivered reminders`);
  } catch (error) {
    console.error('Failed to process delivered reminders:', error);
    throw error;
  }
}