import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { initializeFirebaseAdmin, verifyFirebaseToken, isAdmin } from "./firebaseAuth";
import { insertContactSchema, insertReminderSchema, insertInteractionSchema } from "@shared/schema";
import { generateAISuggestions } from "./services/ai";
import { scheduleOccurrenceGeneration, generateOccurrences, scheduleCSVImport } from "./services/jobs";
import { researchProspect, getResearchStatus } from "./services/research";
import { evaluateContentForContact } from "./services/evaluation";
import { generateMessageDrafts } from "./services/message-generation";
import { handleBrevoWebhook } from "./services/brevo-webhooks";
import { generatePerformanceInsights, updateMessageWithInsights } from "./services/ai-feedback";
import { z } from "zod";
import multer from "multer";
import Papa from "papaparse";

// Configure multer for CSV file upload
const upload = multer({ 
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  }
});

/**
 * Trigger Make.com webhook for message draft events
 */
async function triggerWebhook(event: 'message_approved' | 'message_edited' | 'message_rejected', data: any) {
  try {
    const webhookUrls = {
      message_approved: process.env.MAKE_WEBHOOK_APPROVE,
      message_edited: process.env.MAKE_WEBHOOK_EDIT,
      message_rejected: process.env.MAKE_WEBHOOK_REJECT,
    };

    const webhookUrl = webhookUrls[event];
    
    if (!webhookUrl) {
      console.warn(`[Webhook] No webhook URL configured for event: ${event}`);
      return;
    }

    console.log(`[Webhook] Triggering ${event} webhook`, { draftId: data.draftId });

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        ...data,
      }),
    });

    if (!response.ok) {
      console.error(`[Webhook] Failed to trigger ${event}:`, response.statusText);
    } else {
      console.log(`[Webhook] ✅ Successfully triggered ${event} webhook`);
    }
  } catch (error) {
    console.error(`[Webhook] Error triggering ${event}:`, error);
    // Don't throw - webhook failures shouldn't break the main flow
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize Firebase Admin SDK
  initializeFirebaseAdmin();

  // Auth routes
  app.get('/api/auth/user', verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      let user = await storage.getUser(userId);
      
      // If user doesn't exist, create them automatically
      if (!user) {
        user = await storage.upsertUser({
          id: userId,
          email: req.user.email,
          firstName: req.user.name?.split(' ')[0] || '',
          lastName: req.user.name?.split(' ').slice(1).join(' ') || '',
          profileImageUrl: req.user.picture || undefined,
        });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Check if user exists by email (public endpoint)
  app.post('/api/auth/check-email', async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const userExists = await storage.getUserByEmail(email);
      res.json({ exists: !!userExists });
    } catch (error) {
      console.error("Error checking email:", error);
      res.status(500).json({ message: "Failed to check email" });
    }
  });

  // Capture consent data after authentication
  app.post('/api/auth/capture-consent', verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const { smsConsent, smsConsentDate, phoneNumber, firstName, lastName } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      
      // Update user with consent data and phone number
      await storage.updateUserConsent(userId, {
        smsConsentGiven: smsConsent,
        smsConsentDate: smsConsentDate ? new Date(smsConsentDate) : new Date(),
        smsConsentIpAddress: ipAddress,
        phoneNumber: phoneNumber || undefined
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error capturing consent:", error);
      res.status(500).json({ message: "Failed to capture consent" });
    }
  });

  // Admin routes
  app.get("/api/admin/users", verifyFirebaseToken, isAdmin, async (req: any, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      const result = await storage.getAllUsers(limit, offset, search);
      res.json({
        users: result.users,
        pagination: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit)
        }
      });
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/admin/stats", verifyFirebaseToken, isAdmin, async (req: any, res) => {
    try {
      const stats = await storage.getUserStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  app.get("/api/admin/users/:userId", verifyFirebaseToken, isAdmin, async (req: any, res) => {
    try {
      const { userId } = req.params;
      const [user, activity] = await Promise.all([
        storage.getUser(userId),
        storage.getUserActivity(userId)
      ]);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({ user, activity });
    } catch (error) {
      console.error("Error fetching user details:", error);
      res.status(500).json({ message: "Failed to fetch user details" });
    }
  });

  // Dashboard routes
  app.get("/api/dashboard/stats", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const stats = await storage.getDashboardStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/upcoming", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const limit = parseInt(req.query.limit as string) || 10;
      const upcoming = await storage.getUpcomingOccurrences(userId, limit);
      res.json(upcoming);
    } catch (error) {
      console.error("Error fetching upcoming reminders:", error);
      res.status(500).json({ message: "Failed to fetch upcoming reminders" });
    }
  });

  // Contact routes
  app.get("/api/contacts", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const search = req.query.search as string;
      const tags = req.query.tags ? (req.query.tags as string).split(',') : undefined;
      
      const contacts = await storage.getContacts(userId, search, tags);
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      res.status(500).json({ message: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contact = await storage.getContact(req.params.id, userId);
      
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      res.json(contact);
    } catch (error) {
      console.error("Error fetching contact:", error);
      res.status(500).json({ message: "Failed to fetch contact" });
    }
  });

  app.post("/api/contacts", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const validatedData = insertContactSchema.parse({
        ...req.body,
        userId,
      });
      
      const contact = await storage.createContact(validatedData);
      
      // Log interaction
      await storage.createInteraction({
        userId,
        contactId: contact.id,
        type: "contact_added",
        note: `Added ${contact.fullName}`,
        at: new Date(),
      });
      
      res.status(201).json(contact);
    } catch (error) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Error creating contact:", error);
      res.status(500).json({ message: "Failed to create contact" });
    }
  });

  app.patch("/api/contacts/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const updates = req.body;
      
      const contact = await storage.updateContact(req.params.id, userId, updates);
      
      // Log interaction
      await storage.createInteraction({
        userId,
        contactId: contact.id,
        type: "contact_updated",
        note: `Updated ${contact.fullName}`,
        at: new Date(),
      });
      
      res.json(contact);
    } catch (error) {
      console.error("Error updating contact:", error);
      res.status(500).json({ message: "Failed to update contact" });
    }
  });

  app.delete("/api/contacts/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      await storage.deleteContact(req.params.id, userId);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting contact:", error);
      res.status(500).json({ message: "Failed to delete contact" });
    }
  });

  // Research endpoints for Content Scout
  app.post("/api/contacts/:id/research", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.params.id;
      
      // Verify contact exists and belongs to user
      const contact = await storage.getContact(contactId, userId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      // Build research domain from contact info
      const domain = contact.company || contact.domain || contact.fullName;
      
      if (!domain) {
        return res.status(400).json({ 
          message: "Contact must have company, domain, or name for research" 
        });
      }

      // Run research agent
      const result = await researchProspect(contactId, domain);

      if (result.error) {
        return res.status(500).json({ 
          message: "Research failed", 
          error: result.error 
        });
      }

      res.json({
        message: "Research completed successfully",
        articlesAdded: result.articlesAdded,
      });
    } catch (error) {
      console.error("Error running research:", error);
      res.status(500).json({ 
        message: "Failed to run research",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/contacts/:id/suggestions", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.params.id;
      
      // Verify contact exists and belongs to user
      const contact = await storage.getContact(contactId, userId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      // Get content suggestions
      const suggestions = await storage.getContentSuggestions(contactId);

      res.json(suggestions);
    } catch (error) {
      console.error("Error fetching suggestions:", error);
      res.status(500).json({ message: "Failed to fetch suggestions" });
    }
  });

  app.get("/api/contacts/:id/research-status", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.params.id;
      
      // Verify contact exists and belongs to user
      const contact = await storage.getContact(contactId, userId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      const status = await getResearchStatus(contactId);
      res.json(status);
    } catch (error) {
      console.error("Error fetching research status:", error);
      res.status(500).json({ message: "Failed to fetch research status" });
    }
  });

  // Evaluate content suggestions
  app.post("/api/contacts/:id/evaluate", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.params.id;
      const { suggestionIds } = req.body;
      
      // Verify contact exists and belongs to user
      const contact = await storage.getContact(contactId, userId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      if (!suggestionIds || !Array.isArray(suggestionIds)) {
        return res.status(400).json({ message: "suggestionIds array is required" });
      }

      // Run evaluation
      const result = await evaluateContentForContact(contactId, suggestionIds);

      if (result.error) {
        return res.status(500).json({ 
          message: "Evaluation failed", 
          error: result.error 
        });
      }

      res.json({
        message: "Content evaluated successfully",
        evaluatedCount: result.evaluatedCount,
      });
    } catch (error) {
      console.error("Error evaluating content:", error);
      res.status(500).json({ 
        message: "Failed to evaluate content",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Generate message drafts from evaluated content
  app.post("/api/contacts/:id/generate-drafts", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.params.id;
      const { evaluatedContentIds } = req.body;
      
      // Verify contact exists and belongs to user
      const contact = await storage.getContact(contactId, userId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      if (!evaluatedContentIds || !Array.isArray(evaluatedContentIds)) {
        return res.status(400).json({ message: "evaluatedContentIds array is required" });
      }

      // Generate drafts
      const result = await generateMessageDrafts(contactId, evaluatedContentIds);

      if (result.error) {
        return res.status(500).json({ 
          message: "Draft generation failed", 
          error: result.error 
        });
      }

      res.json({
        message: "Message drafts generated successfully",
        draftsCreated: result.draftsCreated,
      });
    } catch (error) {
      console.error("Error generating drafts:", error);
      res.status(500).json({ 
        message: "Failed to generate drafts",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Get message drafts
  app.get("/api/message-drafts", verifyFirebaseToken, async (req: any, res) => {
    try {
      const status = req.query.status as string | undefined;
      const drafts = await storage.getMessageDrafts(status);
      res.json(drafts);
    } catch (error) {
      console.error("Error fetching message drafts:", error);
      res.status(500).json({ message: "Failed to fetch message drafts" });
    }
  });

  // Edit message draft (before approval)
  app.patch("/api/message-drafts/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const draftId = req.params.id;
      const userId = req.user.uid;
      const { emailDraft, smsDraft, subjectLine1, subjectLine2, subjectLine3 } = req.body;

      const updates: any = {};
      if (emailDraft !== undefined) updates.emailDraft = emailDraft;
      if (smsDraft !== undefined) updates.smsDraft = smsDraft;
      if (subjectLine1 !== undefined) updates.subjectLine1 = subjectLine1;
      if (subjectLine2 !== undefined) updates.subjectLine2 = subjectLine2;
      if (subjectLine3 !== undefined) updates.subjectLine3 = subjectLine3;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: "No fields to update" });
      }

      const draft = await storage.editMessageDraft(draftId, updates, userId);
      
      // Trigger webhook for edit
      await triggerWebhook('message_edited', {
        draftId: draft.id,
        contactId: draft.contactId,
        editedBy: userId,
        editedAt: new Date().toISOString(),
      });

      res.json(draft);
    } catch (error) {
      console.error("Error editing draft:", error);
      res.status(500).json({ message: "Failed to edit draft" });
    }
  });

  // Update message draft status (approve/reject)
  app.patch("/api/message-drafts/:id/status", verifyFirebaseToken, async (req: any, res) => {
    try {
      const draftId = req.params.id;
      const userId = req.user.uid;
      const { status, adminComments } = req.body;
      
      if (!status || !["draft", "approved", "rejected"].includes(status)) {
        return res.status(400).json({ message: "Valid status is required (draft, approved, rejected)" });
      }

      const draft = await storage.updateMessageDraftStatus(draftId, status, userId, adminComments);
      
      // Trigger appropriate webhook based on status
      if (status === 'approved') {
        await triggerWebhook('message_approved', {
          draftId: draft.id,
          contactId: draft.contactId,
          approvedBy: userId,
          approvedAt: new Date().toISOString(),
        });
      } else if (status === 'rejected') {
        await triggerWebhook('message_rejected', {
          draftId: draft.id,
          contactId: draft.contactId,
          rejectedBy: userId,
          rejectedAt: new Date().toISOString(),
          reason: adminComments,
        });
      }

      res.json(draft);
    } catch (error) {
      console.error("Error updating draft status:", error);
      res.status(500).json({ message: "Failed to update draft status" });
    }
  });

  // Content Delivery Endpoints
  
  // Manually trigger delivery for an approved message
  app.post("/api/content-delivery/send/:draftId", verifyFirebaseToken, async (req: any, res) => {
    try {
      const draftId = req.params.draftId;
      const userId = req.user.uid;
      
      // Verify user owns the draft
      const draft = await storage.getMessageDraft(draftId, userId);
      if (!draft) {
        return res.status(404).json({ message: "Message draft not found" });
      }
      
      if (draft.status !== 'approved') {
        return res.status(400).json({ message: "Only approved drafts can be delivered" });
      }
      
      // Trigger delivery via job queue
      const { scheduleContentDelivery } = await import('./services/jobs');
      const jobId = await scheduleContentDelivery(draftId);
      
      res.json({ 
        message: "Delivery queued successfully",
        jobId,
        draftId 
      });
    } catch (error) {
      console.error("Error triggering delivery:", error);
      res.status(500).json({ message: "Failed to trigger delivery" });
    }
  });
  
  // Get delivery status for a message draft
  app.get("/api/content-delivery/status/:draftId", verifyFirebaseToken, async (req: any, res) => {
    try {
      const draftId = req.params.draftId;
      const userId = req.user.uid;
      
      // Verify user owns the draft
      const draft = await storage.getMessageDraft(draftId, userId);
      if (!draft) {
        return res.status(404).json({ message: "Message draft not found" });
      }
      
      // Get delivery records
      const deliveries = await storage.getContentDeliveriesByDraft(draftId);
      
      // Get engagement logs
      const engagementLogs = await storage.getEngagementLogsByContact(draft.contactId);
      const draftEngagements = engagementLogs.filter(log => 
        log.metadata && typeof log.metadata === 'object' && 
        'messageDraftId' in log.metadata && 
        log.metadata.messageDraftId === draftId
      );
      
      res.json({
        draftId,
        contactId: draft.contactId,
        deliveries,
        engagements: draftEngagements,
      });
    } catch (error) {
      console.error("Error fetching delivery status:", error);
      res.status(500).json({ message: "Failed to fetch delivery status" });
    }
  });
  
  // Get all content deliveries (with optional filters)
  app.get("/api/content-delivery/deliveries", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const { status, channel, limit = 50 } = req.query;
      
      // Get all deliveries for user's message drafts
      const allDeliveries = await storage.getAllContentDeliveries(userId, {
        status: status as string,
        channel: channel as 'email' | 'sms',
        limit: parseInt(limit as string),
      });
      
      res.json(allDeliveries);
    } catch (error) {
      console.error("Error fetching deliveries:", error);
      res.status(500).json({ message: "Failed to fetch deliveries" });
    }
  });

  // CSV Import endpoint
  app.post("/api/contacts/import-csv", verifyFirebaseToken, upload.single('file'), async (req: any, res) => {
    try {
      const userId = req.user.uid;
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Parse CSV
      const csvText = req.file.buffer.toString('utf-8');
      const parseResult = Papa.parse(csvText, {
        header: true,
        skipEmptyLines: true,
        transformHeader: (header: string) => header.toLowerCase().trim(),
      });

      if (parseResult.errors.length > 0) {
        console.error("CSV parsing errors:", parseResult.errors);
        return res.status(400).json({ 
          message: "Failed to parse CSV file",
          errors: parseResult.errors.slice(0, 5) // Return first 5 errors
        });
      }

      const csvData = parseResult.data as Array<{
        name?: string;
        company?: string;
        domain?: string;
        linkedin_url?: string;
        website?: string;
      }>;

      // Validate required fields and filter valid rows
      const validRows: Array<{
        name: string;
        company?: string;
        domain?: string;
        linkedin_url?: string;
        website?: string;
      }> = [];
      
      const invalidRows: number[] = [];

      csvData.forEach((row, index) => {
        if (!row.name || row.name.trim() === '') {
          invalidRows.push(index + 2); // +2 for header and 1-based indexing
        } else {
          validRows.push({
            name: row.name,
            company: row.company,
            domain: row.domain,
            linkedin_url: row.linkedin_url,
            website: row.website,
          });
        }
      });

      if (invalidRows.length > 0) {
        return res.status(400).json({
          message: "CSV contains rows with missing name field",
          invalidRows: invalidRows.slice(0, 10)
        });
      }

      if (validRows.length === 0) {
        return res.status(400).json({
          message: "No valid rows found in CSV"
        });
      }

      // Schedule the import job
      const jobId = await scheduleCSVImport(userId, validRows);

      res.json({
        message: "CSV import started",
        jobId,
        rowCount: csvData.length
      });
    } catch (error) {
      console.error("Error uploading CSV:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to process CSV file" 
      });
    }
  });

  // Reminder routes
  app.get("/api/reminders", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const status = req.query.status as string || "active";
      
      const reminders = await storage.getReminders(userId, status);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching reminders:", error);
      res.status(500).json({ message: "Failed to fetch reminders" });
    }
  });

  app.get("/api/reminders/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const reminder = await storage.getReminder(req.params.id, userId);
      
      if (!reminder) {
        return res.status(404).json({ message: "Reminder not found" });
      }
      
      res.json(reminder);
    } catch (error) {
      console.error("Error fetching reminder:", error);
      res.status(500).json({ message: "Failed to fetch reminder" });
    }
  });

  app.post("/api/reminders", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      // Convert date strings to Date objects for all timestamp fields
      const processedData = { ...req.body, userId };
      
      // Convert all potential timestamp fields
      ['specificAt', 'createdAt', 'updatedAt'].forEach(field => {
        if (processedData[field] && typeof processedData[field] === 'string') {
          processedData[field] = new Date(processedData[field]);
        }
      });
      
      const validatedData = insertReminderSchema.parse(processedData);
      
      const reminder = await storage.createReminder(validatedData);
      
      // Generate occurrences
      await generateOccurrences(reminder);
      
      
      // Log interaction
      await storage.createInteraction({
        userId,
        contactId: reminder.contactId,
        reminderId: reminder.id,
        type: "reminder_created",
        note: `Created ${reminder.scheduleType} reminder`,
        at: new Date(),
      });
      
      res.status(201).json(reminder);
    } catch (error) {
      if (error instanceof Error && error.name === 'ZodError') {
        console.error("Validation error creating reminder:", (error as any).errors);
        return res.status(400).json({ 
          message: "Validation error", 
          errors: (error as any).errors
        });
      }
      console.error("Error creating reminder:", error);
      res.status(500).json({ message: "Failed to create reminder" });
    }
  });

  app.patch("/api/reminders/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const updates = req.body;
      
      const reminder = await storage.updateReminder(req.params.id, userId, updates);
      
      // Regenerate occurrences if schedule changed
      if (updates.scheduleType || updates.specificAt || updates.cadenceEveryValue || updates.cadenceEveryUnit || updates.cadenceTotalRepeats) {
        await scheduleOccurrenceGeneration(reminder.id);
      }
      
      res.json(reminder);
    } catch (error) {
      console.error("Error updating reminder:", error);
      res.status(500).json({ message: "Failed to update reminder" });
    }
  });

  app.delete("/api/reminders/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      await storage.deleteReminder(req.params.id, userId);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reminder:", error);
      res.status(500).json({ message: "Failed to delete reminder" });
    }
  });

  // AI suggestions route
  app.post("/api/ai/suggestions", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const { contactId, context } = req.body;
      
      const user = await storage.getUser(userId);
      const contact = await storage.getContact(contactId, userId);
      
      if (!user || !contact) {
        return res.status(404).json({ message: "User or contact not found" });
      }
      
      const suggestions = await generateAISuggestions(contact, user, context);
      
      // Log interaction
      await storage.createInteraction({
        userId,
        contactId,
        type: "ai_suggestion_generated",
        note: "Generated AI suggestions",
        at: new Date(),
      });
      
      res.json(suggestions);
    } catch (error) {
      console.error("Error generating AI suggestions:", error);
      res.status(500).json({ message: "Failed to generate AI suggestions" });
    }
  });

  // Interaction routes
  app.get("/api/interactions", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const contactId = req.query.contactId as string;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const interactions = await storage.getInteractions(userId, contactId, limit);
      res.json(interactions);
    } catch (error) {
      console.error("Error fetching interactions:", error);
      res.status(500).json({ message: "Failed to fetch interactions" });
    }
  });

  app.post("/api/interactions", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const validatedData = insertInteractionSchema.parse({
        ...req.body,
        userId,
      });
      
      const interaction = await storage.createInteraction(validatedData);
      res.status(201).json(interaction);
    } catch (error) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Error creating interaction:", error);
      res.status(500).json({ message: "Failed to create interaction" });
    }
  });

  // Settings routes
  app.get("/api/settings", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Return user settings without sensitive data
      const settings = {
        timezone: user.timezone,
        defaultNotifyEmail: user.defaultNotifyEmail,
        defaultNotifySms: user.defaultNotifySms,
        defaultReminderHour: user.defaultReminderHour,
        aiTone: user.aiTone,
        aiLength: user.aiLength,
      };
      
      res.json(settings);
    } catch (error) {
      console.error("Error fetching settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  app.patch("/api/settings", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const updates = req.body;
      
      // Validate allowed settings fields
      const allowedFields = [
        'timezone', 'defaultNotifyEmail', 'defaultNotifySms', 
        'defaultReminderHour', 'aiTone', 'aiLength'
      ];
      
      const filteredUpdates = Object.keys(updates)
        .filter(key => allowedFields.includes(key))
        .reduce((obj, key) => {
          obj[key] = updates[key];
          return obj;
        }, {} as any);
      
      const user = await storage.updateUserSettings(userId, filteredUpdates);
      res.json(user);
    } catch (error) {
      console.error("Error updating settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Test notification route
  app.post("/api/settings/test-notification", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Actually send test notifications
      const { sendEmailReminder, sendSmsReminder } = await import('./services/notifications');
      
      // Create fake data for testing
      const testContact = {
        id: 'test',
        email: null,
        fullName: 'Test Contact',
        createdAt: new Date(),
        updatedAt: new Date(),
        userId: userId,
        phone: null,
        relationshipNature: 'Test relationship',
        importanceReason: null,
        likes: null,
        demographics: null,
        birthday: null,
        tags: [],
        notes: null,
        notesEncrypted: null
      };
      
      const testOccurrence = {
        id: 'test',
        reminderId: 'test',
        dueAt: new Date(),
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const testSuggestions = {
        whyNow: 'This is a test notification from ReachBack',
        topics: ['Testing notifications', 'Making sure everything works'],
        draftMessage: 'Hi! This is a test message to verify that notifications are working properly.'
      };
      
      const results: {
        email: { success: boolean; error?: string; messageId?: string };
        sms: { success: boolean; error?: string; messageId?: string };
      } = {
        email: { success: false, error: 'Email disabled' },
        sms: { success: false, error: 'SMS disabled' }
      };
      
      // Test email if user has email notifications enabled
      if (user.defaultNotifyEmail && user.email) {
        console.log('Attempting to send test email to:', user.email);
        results.email = await sendEmailReminder(user, testContact, testOccurrence, testSuggestions);
      }
      
      // Test SMS if user has SMS notifications enabled  
      if (user.defaultNotifySms) {
        console.log('Attempting to send test SMS - user has SMS enabled');
        results.sms = await sendSmsReminder(user, testContact, testOccurrence, testSuggestions);
      }
      
      console.log('Test notification results:', results);
      
      res.json({ 
        message: "Test notification completed",
        results: results
      });
    } catch (error) {
      console.error("Error sending test notification:", error);
      res.status(500).json({ 
        message: "Failed to send test notification", 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // ============================================
  // BREVO WEBHOOK ENDPOINTS (Phase 7)
  // ============================================
  
  // Brevo webhook receiver (no auth - Brevo sends these directly)
  app.post("/api/brevo/webhook", async (req, res) => {
    try {
      console.log("[BrevoWebhook] Received webhook event:", req.body.event);
      
      // Brevo sends webhook events as individual objects or arrays
      const events = Array.isArray(req.body) ? req.body : [req.body];
      
      // Process each event
      for (const event of events) {
        await handleBrevoWebhook(event);
      }
      
      res.status(200).json({ success: true });
    } catch (error) {
      console.error("[BrevoWebhook] Error processing webhook:", error);
      res.status(500).json({ 
        error: "Webhook processing failed",
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get analytics for a specific message draft
  app.get("/api/analytics/message/:draftId", verifyFirebaseToken, async (req: any, res) => {
    try {
      const { draftId } = req.params;
      
      // Get message draft and verify user has access
      const draft = await storage.getMessageDraft(draftId, req.user.id);
      if (!draft) {
        return res.status(404).json({ error: "Message draft not found" });
      }
      
      // Get all deliveries for this message
      const deliveries = await storage.getContentDeliveriesByDraft(draftId);
      
      // Get analytics for each delivery
      const analytics = await Promise.all(
        deliveries.map(d => storage.getMessageAnalyticsByDeliveryId(d.id))
      );
      
      // Calculate aggregate metrics
      const validAnalytics = analytics.filter(a => a !== undefined);
      const totalDelivered = validAnalytics.filter(a => a.delivered).length;
      const totalOpened = validAnalytics.filter(a => a.opened).length;
      const totalClicked = validAnalytics.filter(a => a.clicked).length;
      const totalReplied = validAnalytics.filter(a => a.replied).length;
      
      const aggregate = {
        totalSent: deliveries.length,
        totalDelivered,
        totalOpened,
        totalClicked,
        totalReplied,
        openRate: totalDelivered > 0 ? (totalOpened / totalDelivered) * 100 : 0,
        clickRate: totalOpened > 0 ? (totalClicked / totalOpened) * 100 : 0,
        replyRate: totalDelivered > 0 ? (totalReplied / totalDelivered) * 100 : 0,
      };
      
      res.json({
        draft,
        deliveries,
        analytics: validAnalytics,
        aggregate,
      });
    } catch (error) {
      console.error("[Analytics] Error fetching message analytics:", error);
      res.status(500).json({ 
        error: "Failed to fetch analytics",
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Generate AI insights for a message draft
  app.post("/api/analytics/insights/:draftId", verifyFirebaseToken, async (req: any, res) => {
    try {
      const { draftId } = req.params;
      
      // Get message draft and verify user has access
      const draft = await storage.getMessageDraft(draftId, req.user.id);
      if (!draft) {
        return res.status(404).json({ error: "Message draft not found" });
      }
      
      // Generate insights
      const insights = await generatePerformanceInsights(draftId);
      
      // Update message analytics with insights
      await updateMessageWithInsights(draftId);
      
      res.json({ insights });
    } catch (error) {
      console.error("[Analytics] Error generating insights:", error);
      res.status(500).json({ 
        error: "Failed to generate insights",
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Test endpoint for triggering notifications manually (development only)
  app.post("/api/test/trigger-notifications", verifyFirebaseToken, async (req: any, res) => {
    try {
      console.log("Manually triggering notification dispatch...");
      const { handleDueDispatcher } = await import('./services/jobs');
      await handleDueDispatcher();
      res.json({ message: "Notification dispatch triggered successfully" });
    } catch (error) {
      console.error("Error triggering notifications:", error);
      res.status(500).json({ 
        message: "Failed to trigger notifications", 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
