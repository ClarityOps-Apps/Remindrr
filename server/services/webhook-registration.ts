import SibApiV3Sdk from '@getbrevo/brevo';

const apiInstance = new SibApiV3Sdk.WebhooksApi();
apiInstance.setApiKey(SibApiV3Sdk.WebhooksApiApiKeys.apiKey, process.env.BREVO_API_KEY || '');

export interface WebhookConfig {
  url: string;
  description: string;
  events: string[];
  type: 'transactional' | 'marketing' | 'inbound';
}

export async function getWebhooks(): Promise<any[]> {
  try {
    const response = await apiInstance.getWebhooks();
    console.log('[WebhookRegistration] Retrieved webhooks:', response.webhooks?.length || 0);
    return response.webhooks || [];
  } catch (error) {
    console.error('[WebhookRegistration] Error getting webhooks:', error);
    throw error;
  }
}

export async function createWebhook(config: WebhookConfig): Promise<any> {
  try {
    console.log('[WebhookRegistration] Creating webhook:', config.description);
    
    const webhookData = new SibApiV3Sdk.CreateWebhook();
    webhookData.url = config.url;
    webhookData.description = config.description;
    webhookData.events = config.events;
    webhookData.type = config.type;
    
    const response = await apiInstance.createWebhook(webhookData);
    console.log('[WebhookRegistration] ✅ Webhook created:', response.id);
    return response;
  } catch (error) {
    console.error('[WebhookRegistration] Error creating webhook:', error);
    throw error;
  }
}

export async function deleteWebhook(webhookId: number): Promise<void> {
  try {
    console.log('[WebhookRegistration] Deleting webhook:', webhookId);
    await apiInstance.deleteWebhook(webhookId);
    console.log('[WebhookRegistration] ✅ Webhook deleted');
  } catch (error) {
    console.error('[WebhookRegistration] Error deleting webhook:', error);
    throw error;
  }
}

export async function updateWebhook(webhookId: number, config: Partial<WebhookConfig>): Promise<any> {
  try {
    console.log('[WebhookRegistration] Updating webhook:', webhookId);
    
    const webhookData = new SibApiV3Sdk.UpdateWebhook();
    if (config.url) webhookData.url = config.url;
    if (config.description) webhookData.description = config.description;
    if (config.events) webhookData.events = config.events;
    
    const response = await apiInstance.updateWebhook(webhookId, webhookData);
    console.log('[WebhookRegistration] ✅ Webhook updated');
    return response;
  } catch (error) {
    console.error('[WebhookRegistration] Error updating webhook:', error);
    throw error;
  }
}

/**
 * Register or update Remindrr's webhook endpoint with Brevo
 * This should be called on application startup or via admin endpoint
 */
export async function registerReminderWebhooks(baseUrl: string): Promise<void> {
  try {
    const webhookUrl = `${baseUrl}/api/brevo/webhook`;
    console.log('[WebhookRegistration] Registering Remindrr webhooks at:', webhookUrl);
    
    // Get existing webhooks
    const existingWebhooks = await getWebhooks();
    
    // Check if our webhook already exists
    const reminderrWebhook = existingWebhooks.find(w => 
      w.url === webhookUrl || w.description?.includes('Remindrr')
    );
    
    // Events we want to track for Content Scout
    const events = [
      'delivered',
      'opened',      // Email opened
      'click',       // Link clicked
      'hard_bounce', // Permanent delivery failure
      'soft_bounce', // Temporary delivery failure
      'spam',        // Marked as spam
      'unsubscribed', // Unsubscribed from list
      'unique_opened', // First time opened (deduped)
    ];
    
    if (reminderrWebhook) {
      console.log('[WebhookRegistration] Webhook already exists, updating...');
      await updateWebhook(reminderrWebhook.id, {
        url: webhookUrl,
        events,
      });
    } else {
      console.log('[WebhookRegistration] Creating new webhook...');
      await createWebhook({
        url: webhookUrl,
        description: 'Remindrr Content Scout Analytics Webhook',
        events,
        type: 'transactional',
      });
    }
    
    console.log('[WebhookRegistration] ✅ Webhooks registered successfully');
  } catch (error) {
    console.error('[WebhookRegistration] Failed to register webhooks:', error);
    // Don't throw - webhook registration failure shouldn't crash the app
  }
}

/**
 * Test webhook by sending a test event from Brevo
 */
export async function testWebhook(webhookId: number): Promise<void> {
  try {
    console.log('[WebhookRegistration] Testing webhook:', webhookId);
    // Note: Brevo API doesn't have a direct test endpoint
    // Testing would need to be done by sending actual emails
    console.log('[WebhookRegistration] To test webhook, send a test email through Brevo');
  } catch (error) {
    console.error('[WebhookRegistration] Error testing webhook:', error);
    throw error;
  }
}
