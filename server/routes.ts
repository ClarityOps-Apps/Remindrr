import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { initializeFirebaseAdmin, verifyFirebaseToken, isAdmin } from "./firebaseAuth";
import { insertContactSchema, insertReminderSchema, insertInteractionSchema, insertTemplateSchema } from "@shared/schema";
import { generateAISuggestions } from "./services/ai";
import { scheduleOccurrenceGeneration, generateOccurrences } from "./services/jobs";
import { generateTemplateName } from "./services/ai-template-naming";
import { z } from "zod";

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
      
      // Create template if user opted in
      if (req.body.saveAsTemplate) {
        const createTemplate = async () => {
          try {
            // Extract categories and custom notes from reasonOverride
            const categories: string[] = [];
            let customNotes = '';
            
            if (reminder.reasonOverride) {
              const parts = reminder.reasonOverride.split(' • ');
              const knownCategories = [
                "Prospect follow up", "Gentle nudge", "News update", "Birthday", "Anniversary",
                "Offer help", "Ask for help", "Congratulations", "Travel", "Hiring",
                "Promotion", "Certifications", "Speaking gigs", "Family milestones",
                "Move or relocate", "Travel plans", "Religious/holiday", "Business event",
                "Social update", "Other"
              ];
              
              parts.forEach(part => {
                if (knownCategories.includes(part)) {
                  categories.push(part);
                } else {
                  customNotes += (customNotes ? ' • ' : '') + part;
                }
              });
            }
            
            // Generate AI template name
            const templateName = await generateTemplateName({
              categories,
              customNotes,
              templateType: req.body.templateType || 'fast',
              notifyEmail: reminder.notifyEmail,
              notifySms: reminder.notifySms
            });
            
            // Create template with timing information
            await storage.createTemplate({
              userId,
              name: templateName,
              templateType: req.body.templateType || 'fast',
              categories,
              customNotes,
              notifyEmail: reminder.notifyEmail ?? true,
              notifySms: reminder.notifySms ?? false,
              advancedConfig: {
                scheduleType: reminder.scheduleType,
                specificAt: reminder.specificAt,
                cadenceEveryValue: reminder.cadenceEveryValue,
                cadenceEveryUnit: reminder.cadenceEveryUnit,
                cadenceTotalRepeats: reminder.cadenceTotalRepeats
              }
            });
          } catch (error) {
            console.error('Error creating template:', error);
            // Don't fail the reminder creation if template creation fails
          }
        };
        
        // Create template asynchronously (don't wait)
        createTemplate();
      }
      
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
      const updates = { ...req.body };
      
      // Convert all potential timestamp fields to Date objects
      ['specificAt', 'createdAt', 'updatedAt'].forEach(field => {
        if (updates[field] && typeof updates[field] === 'string') {
          updates[field] = new Date(updates[field]);
        }
      });
      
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

  // Template routes
  app.get("/api/templates", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const templates = await storage.getTemplates(userId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching templates:", error);
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  app.get("/api/templates/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const template = await storage.getTemplate(req.params.id, userId);
      
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      
      res.json(template);
    } catch (error) {
      console.error("Error fetching template:", error);
      res.status(500).json({ message: "Failed to fetch template" });
    }
  });

  app.post("/api/templates", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const validatedData = insertTemplateSchema.parse({
        ...req.body,
        userId,
      });
      
      const template = await storage.createTemplate(validatedData);
      res.status(201).json(template);
    } catch (error) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      console.error("Error creating template:", error);
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  app.patch("/api/templates/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const updates = req.body;
      
      const template = await storage.updateTemplate(req.params.id, userId, updates);
      res.json(template);
    } catch (error) {
      console.error("Error updating template:", error);
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  app.delete("/api/templates/:id", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      await storage.deleteTemplate(req.params.id, userId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting template:", error);
      res.status(500).json({ message: "Failed to delete template" });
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
        quietHoursStart: user.quietHoursStart,
        quietHoursEnd: user.quietHoursEnd,
        aiTone: user.aiTone,
        aiLength: user.aiLength,
        firstName: user.firstName,
        lastName: user.lastName,
        phoneNumber: user.phoneNumber,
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
        'defaultReminderHour', 'quietHoursStart', 'quietHoursEnd',
        'aiTone', 'aiLength', 'firstName', 'lastName', 'phoneNumber'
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
        state: 'pending' as const,
        lastError: null,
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
        const testShortLink = `${process.env.BASE_URL || 'https://remindrr.clarityops.co'}/contact/${testContact.id}`;
        console.log('🔗 Test SMS shortLink:', testShortLink);
        results.sms = await sendSmsReminder(user, testContact, testOccurrence, testSuggestions, testShortLink);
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

  // Onboarding routes
  app.get("/api/onboarding", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({
        hasCompletedTour: user.hasCompletedTour,
        tourCompletedAt: user.tourCompletedAt,
        lastSeenFeature: user.lastSeenFeature
      });
    } catch (error) {
      console.error("Error fetching onboarding state:", error);
      res.status(500).json({ message: "Failed to fetch onboarding state" });
    }
  });

  app.patch("/api/onboarding", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const updates = req.body;
      
      // Validate allowed fields
      const allowedFields = ['hasCompletedTour', 'tourCompletedAt', 'lastSeenFeature'];
      const filteredUpdates = Object.keys(updates)
        .filter(key => allowedFields.includes(key))
        .reduce((obj, key) => {
          obj[key] = updates[key];
          return obj;
        }, {} as any);

      if (Object.keys(filteredUpdates).length === 0) {
        return res.status(400).json({ message: "No valid fields to update" });
      }

      // Convert date strings to Date objects
      if (filteredUpdates.tourCompletedAt && typeof filteredUpdates.tourCompletedAt === 'string') {
        filteredUpdates.tourCompletedAt = new Date(filteredUpdates.tourCompletedAt);
      }

      const user = await storage.updateUserSettings(userId, filteredUpdates);
      
      res.json({
        hasCompletedTour: user.hasCompletedTour,
        tourCompletedAt: user.tourCompletedAt,
        lastSeenFeature: user.lastSeenFeature
      });
    } catch (error) {
      console.error("Error updating onboarding state:", error);
      res.status(500).json({ message: "Failed to update onboarding state" });
    }
  });

  // Reminder completion route
  app.post("/api/reminders/:id/complete", verifyFirebaseToken, async (req: any, res) => {
    try {
      const userId = req.user.uid;
      const reminderId = req.params.id;
      const { note } = req.body;

      const { markReminderAsCompleted } = await import('./services/reminder-lifecycle');
      await markReminderAsCompleted(reminderId, userId, note);

      res.json({ message: "Reminder marked as completed successfully" });
    } catch (error) {
      console.error("Error completing reminder:", error);
      res.status(500).json({ 
        message: "Failed to complete reminder", 
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
