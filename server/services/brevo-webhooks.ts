import { storage } from '../storage';

export interface BrevoWebhookEvent {
  event: string;
  email: string;
  id?: number;
  date?: string;
  ts?: number;
  'message-id'?: string;
  ts_event?: number;
  ts_epoch?: number;
  subject?: string;
  tag?: string | string[];
  tags?: string[];
  sending_ip?: string;
  template_id?: number;
  contact_id?: number;
  link?: string;
  user_agent?: string;
  device_used?: string;
  reason?: string;
  // SMS specific
  to?: string;
  reply?: string;
  msg_status?: string;
}

export async function handleBrevoWebhook(event: BrevoWebhookEvent): Promise<void> {
  console.log(`[BrevoWebhook] Received event: ${event.event} for ${event.email || event.to}`);
  
  try {
    const messageId = event['message-id'];
    if (!messageId) {
      console.warn('[BrevoWebhook] No message-id in event, skipping');
      return;
    }

    // Find the delivery record by Brevo message ID (stored as externalId)
    const delivery = await storage.findContentDeliveryByExternalId(messageId);
    if (!delivery) {
      console.warn(`[BrevoWebhook] No delivery found for message-id: ${messageId}`);
      return;
    }

    console.log(`[BrevoWebhook] Found delivery ${delivery.id} for message ${messageId}`);

    // Get or create analytics record for this delivery
    let analytics = await storage.getMessageAnalyticsByDeliveryId(delivery.id);
    if (!analytics) {
      console.log(`[BrevoWebhook] Creating new analytics record for delivery ${delivery.id}`);
      analytics = await storage.createMessageAnalytics({
        messageDraftId: delivery.messageDraftId,
        deliveryId: delivery.id,
        contactId: delivery.contactId,
        tone: null,
        subjectLine: null,
        contentType: 'email',
      });
    }

    // Process event based on type
    switch (event.event) {
      case 'delivered':
        await handleDeliveredEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'opened':
      case 'unique_opened':
        await handleOpenedEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'click':
        await handleClickEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'hard_bounce':
      case 'soft_bounce':
        await handleBounceEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'spam':
        await handleSpamEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'unsubscribed':
        await handleUnsubscribeEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      case 'replied':
        await handleReplyEvent(event, delivery.id, delivery.contactId, analytics.id);
        break;
      
      default:
        console.log(`[BrevoWebhook] Unhandled event type: ${event.event}`);
    }

    // Recalculate performance metrics
    await updateAnalyticsMetrics(analytics.id);
    
  } catch (error) {
    console.error('[BrevoWebhook] Error processing webhook:', error);
    throw error;
  }
}

async function handleDeliveredEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  console.log(`[BrevoWebhook] Email delivered to ${event.email}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: 'email_delivered',
    metadata: {
      email: event.email,
      sendingIp: event.sending_ip,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics
  await storage.updateMessageAnalytics(analyticsId, {
    delivered: true,
    deliveredAt: event.ts_epoch ? new Date(event.ts_epoch) : new Date(),
  });

  // Update delivery status
  await storage.updateContentDeliveryStatus(deliveryId, 'delivered');
}

async function handleOpenedEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  const isUniqueOpen = event.event === 'unique_opened';
  console.log(`[BrevoWebhook] Email ${isUniqueOpen ? 'first' : 'subsequently'} opened by ${event.email}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: isUniqueOpen ? 'email_opened_first' : 'email_opened',
    metadata: {
      email: event.email,
      userAgent: event.user_agent,
      device: event.device_used,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics
  const updates: any = {
    opened: true,
  };
  
  if (isUniqueOpen) {
    updates.firstOpenedAt = event.ts_epoch ? new Date(event.ts_epoch) : new Date();
  }
  
  // Increment open count
  const analytics = await storage.getMessageAnalyticsById(analyticsId);
  if (analytics) {
    updates.openCount = (analytics.openCount || 0) + 1;
  }

  await storage.updateMessageAnalytics(analyticsId, updates);
}

async function handleClickEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  console.log(`[BrevoWebhook] Link clicked by ${event.email}: ${event.link}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: 'email_clicked',
    metadata: {
      email: event.email,
      link: event.link,
      userAgent: event.user_agent,
      device: event.device_used,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics
  const analytics = await storage.getMessageAnalyticsById(analyticsId);
  const updates: any = {
    clicked: true,
    clickCount: analytics ? (analytics.clickCount || 0) + 1 : 1,
  };
  
  // Set first clicked timestamp if this is the first click
  if (analytics && !analytics.firstClickedAt) {
    updates.firstClickedAt = event.ts_epoch ? new Date(event.ts_epoch) : new Date();
  }

  await storage.updateMessageAnalytics(analyticsId, updates);
}

async function handleBounceEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  const isHardBounce = event.event === 'hard_bounce';
  console.log(`[BrevoWebhook] ${isHardBounce ? 'Hard' : 'Soft'} bounce for ${event.email}: ${event.reason}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: isHardBounce ? 'email_bounced_hard' : 'email_bounced_soft',
    metadata: {
      email: event.email,
      reason: event.reason,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics
  await storage.updateMessageAnalytics(analyticsId, {
    bounced: true,
  });

  // Update delivery status
  await storage.updateContentDeliveryStatus(deliveryId, 'bounced');
}

async function handleSpamEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  console.log(`[BrevoWebhook] Spam complaint from ${event.email}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: 'email_spam',
    metadata: {
      email: event.email,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics - spam is very negative for performance
  await storage.updateMessageAnalytics(analyticsId, {
    performanceScore: -100, // Penalize spam complaints heavily
  });
}

async function handleUnsubscribeEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  console.log(`[BrevoWebhook] Unsubscribe from ${event.email}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: 'email_unsubscribed',
    metadata: {
      email: event.email,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics
  await storage.updateMessageAnalytics(analyticsId, {
    unsubscribed: true,
    performanceScore: -50, // Negative score for unsubscribes
  });
}

async function handleReplyEvent(
  event: BrevoWebhookEvent, 
  deliveryId: string, 
  contactId: string,
  analyticsId: string
): Promise<void> {
  console.log(`[BrevoWebhook] Reply received from ${event.email || event.to}`);
  
  // Log engagement event
  await storage.createEngagementLog({
    contactId,
    deliveryId,
    eventType: 'email_replied',
    metadata: {
      email: event.email || event.to,
      reply: event.reply,
      timestamp: event.ts_event || event.ts_epoch,
    },
  });

  // Update analytics - replies are the best engagement
  await storage.updateMessageAnalytics(analyticsId, {
    replied: true,
    repliedAt: event.ts_epoch ? new Date(event.ts_epoch) : new Date(),
    performanceScore: 100, // Maximum score for replies
  });
}

async function updateAnalyticsMetrics(analyticsId: string): Promise<void> {
  const analytics = await storage.getMessageAnalyticsById(analyticsId);
  if (!analytics) return;

  const updates: any = {};

  // Calculate open rate (opens / delivered * 100)
  if (analytics.delivered) {
    updates.openRate = analytics.opened ? 100 : 0;
  }

  // Calculate click rate (clicks / opens * 100)
  if (analytics.opened) {
    const clickCount = analytics.clickCount || 0;
    const openCount = analytics.openCount || 1;
    updates.clickRate = analytics.clicked ? Math.round((clickCount / openCount) * 100) : 0;
  }

  // Calculate performance score
  let score = 0;
  if (analytics.delivered) score += 10;
  if (analytics.opened) score += 20;
  if (analytics.clicked) score += 30;
  if (analytics.replied) score += 100;
  if (analytics.bounced) score -= 50;
  if (analytics.unsubscribed) score -= 50;
  
  // Don't override manually set scores for spam/unsubscribe
  const currentScore = analytics.performanceScore || 0;
  if (currentScore >= 0 || currentScore === 0) {
    updates.performanceScore = Math.max(-100, Math.min(100, score));
  }

  if (Object.keys(updates).length > 0) {
    await storage.updateMessageAnalytics(analyticsId, updates);
    console.log(`[BrevoWebhook] Updated analytics ${analyticsId} with metrics:`, updates);
  }
}
