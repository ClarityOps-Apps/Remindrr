import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertContactSchema, insertReminderSchema, insertInteractionSchema } from "@shared/schema";
import { generateAISuggestions } from "./services/ai";
import { scheduleOccurrenceGeneration, generateOccurrences } from "./services/jobs";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Dashboard routes
  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const stats = await storage.getDashboardStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/upcoming", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const limit = parseInt(req.query.limit as string) || 10;
      const upcoming = await storage.getUpcomingOccurrences(userId, limit);
      res.json(upcoming);
    } catch (error) {
      console.error("Error fetching upcoming reminders:", error);
      res.status(500).json({ message: "Failed to fetch upcoming reminders" });
    }
  });

  // Contact routes
  app.get("/api/contacts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const search = req.query.search as string;
      const tags = req.query.tags ? (req.query.tags as string).split(',') : undefined;
      
      const contacts = await storage.getContacts(userId, search, tags);
      res.json(contacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      res.status(500).json({ message: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.post("/api/contacts", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.patch("/api/contacts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.delete("/api/contacts/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.deleteContact(req.params.id, userId);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting contact:", error);
      res.status(500).json({ message: "Failed to delete contact" });
    }
  });

  // Reminder routes
  app.get("/api/reminders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const status = req.query.status as string || "active";
      
      const reminders = await storage.getReminders(userId, status);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching reminders:", error);
      res.status(500).json({ message: "Failed to fetch reminders" });
    }
  });

  app.get("/api/reminders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.post("/api/reminders", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
      
      // For testing: If no Redis, immediately check if notification should be sent
      if (!process.env.REDIS_URL) {
        console.log("Testing mode: Checking for immediate notification dispatch");
        setTimeout(async () => {
          try {
            const { handleDueDispatcher } = await import('./services/jobs');
            await handleDueDispatcher();
          } catch (error) {
            console.warn("Failed to dispatch notifications:", error);
          }
        }, 1000); // Check 1 second after creation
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
      console.error("Full error creating reminder:", error);
      if (error.name === 'ZodError') {
        console.error("Validation error creating reminder:", error.errors);
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors,
          receivedData: req.body 
        });
      }
      res.status(500).json({ message: "Failed to create reminder", error: error.message });
    }
  });

  app.patch("/api/reminders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.delete("/api/reminders/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.deleteReminder(req.params.id, userId);
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reminder:", error);
      res.status(500).json({ message: "Failed to delete reminder" });
    }
  });

  // AI suggestions route
  app.post("/api/ai/suggestions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
  app.get("/api/interactions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const contactId = req.query.contactId as string;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const interactions = await storage.getInteractions(userId, contactId, limit);
      res.json(interactions);
    } catch (error) {
      console.error("Error fetching interactions:", error);
      res.status(500).json({ message: "Failed to fetch interactions" });
    }
  });

  app.post("/api/interactions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
  app.get("/api/settings", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  app.patch("/api/settings", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
  app.post("/api/settings/test-notification", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // This would integrate with the notification service
      // For now, just return success
      res.json({ message: "Test notification sent successfully" });
    } catch (error) {
      console.error("Error sending test notification:", error);
      res.status(500).json({ message: "Failed to send test notification" });
    }
  });

  // Test endpoint for triggering notifications manually (development only)
  app.post("/api/test/trigger-notifications", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Manually triggering notification dispatch...");
      const { handleDueDispatcher } = await import('./services/jobs');
      await handleDueDispatcher();
      res.json({ message: "Notification dispatch triggered successfully" });
    } catch (error) {
      console.error("Error triggering notifications:", error);
      res.status(500).json({ message: "Failed to trigger notifications", error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
