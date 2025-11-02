import {
  users,
  contacts,
  reminders,
  reminderOccurrences,
  deliveries,
  interactions,
  contentSuggestions,
  evaluatedContent,
  messageDrafts,
  contentDeliveries,
  engagementLogs,
  messageAnalytics,
  type User,
  type UpsertUser,
  type Contact,
  type InsertContact,
  type ContactWithStats,
  type Reminder,
  type InsertReminder,
  type ReminderWithDetails,
  type ReminderOccurrence,
  type Delivery,
  type InsertInteraction,
  type Interaction,
  type InteractionWithDetails,
  type ContentSuggestion,
  type InsertContentSuggestion,
  type EvaluatedContent,
  type InsertEvaluatedContent,
  type MessageDraft,
  type InsertMessageDraft,
  type MessageDraftWithDetails,
  type ContentDelivery,
  type InsertContentDelivery,
  type EngagementLog,
  type InsertEngagementLog,
  type MessageAnalytics,
  type InsertMessageAnalytics,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, or, gte, lte, inArray, sql, count } from "drizzle-orm";
import { encrypt, decrypt } from "./services/encryption";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserSettings(id: string, settings: Partial<User>): Promise<User>;
  updateUserConsent(id: string, consent: { smsConsentGiven: boolean; smsConsentDate: Date; smsConsentIpAddress: string; phoneNumber?: string; firstName?: string; lastName?: string }): Promise<User>;

  // Admin operations
  getAllUsers(limit?: number, offset?: number, search?: string): Promise<{ users: User[]; total: number }>;
  getUserStats(): Promise<{ totalUsers: number; newUsersThisMonth: number; smsConsentRate: number }>;
  getUserActivity(userId: string): Promise<any[]>;

  // Contact operations
  getContacts(userId: string, search?: string, tags?: string[]): Promise<ContactWithStats[]>;
  getContact(id: string, userId: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact & { notes?: string }): Promise<Contact>;
  updateContact(id: string, userId: string, updates: Partial<InsertContact & { notes?: string }>): Promise<Contact>;
  deleteContact(id: string, userId: string): Promise<void>;
  bulkImportContacts(userId: string, contacts: Omit<InsertContact, 'userId'>[]): Promise<{ 
    added: number; 
    skipped: number; 
    errors: { row: number; error: string }[] 
  }>;

  // Reminder operations
  getReminders(userId: string, status?: string): Promise<ReminderWithDetails[]>;
  getReminder(id: string, userId: string): Promise<ReminderWithDetails | undefined>;
  createReminder(reminder: InsertReminder): Promise<Reminder>;
  updateReminder(id: string, userId: string, updates: Partial<InsertReminder>): Promise<Reminder>;
  deleteReminder(id: string, userId: string): Promise<void>;

  // Reminder occurrence operations
  getUpcomingOccurrences(userId: string, limit?: number): Promise<(ReminderOccurrence & { contact: Contact, reminder: Reminder })[]>;
  getPendingOccurrences(beforeTime: Date): Promise<(ReminderOccurrence & { reminder: Reminder & { contact: Contact, user: User } })[]>;
  createOccurrences(occurrences: Omit<ReminderOccurrence, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<void>;
  updateOccurrenceState(id: string, state: string, error?: string): Promise<void>;

  // Delivery operations (legacy reminder system)
  createDelivery(delivery: Omit<Delivery, 'id' | 'createdAt'>): Promise<Delivery>;
  
  // Content Delivery operations (Content Scout)
  createContentDelivery(delivery: InsertContentDelivery): Promise<ContentDelivery>;
  getDeliveriesByDraft(messageDraftId: string): Promise<ContentDelivery[]>;
  getDeliveriesByContact(contactId: string): Promise<ContentDelivery[]>;
  updateContentDeliveryStatus(id: string, status: string): Promise<ContentDelivery>;
  
  // Delivery Error operations
  createDeliveryError(error: {
    messageDraftId: string;
    contactId: string;
    errorType: string;
    errorMessage: string;
    attemptNumber: number;
  }): Promise<void>;

  // Interaction operations
  getInteractions(userId: string, contactId?: string, limit?: number): Promise<InteractionWithDetails[]>;
  createInteraction(interaction: InsertInteraction): Promise<Interaction>;

  // Dashboard stats
  getDashboardStats(userId: string): Promise<{
    totalContacts: number;
    pendingReminders: number;
    thisWeekReaches: number;
    streakDays: number;
  }>;

  // Content Scout operations
  // Content Suggestions
  createContentSuggestions(suggestions: InsertContentSuggestion[]): Promise<ContentSuggestion[]>;
  getContentSuggestions(contactId: string): Promise<ContentSuggestion[]>;
  getContentSuggestionById(id: string): Promise<ContentSuggestion | undefined>;
  
  // Evaluated Content
  createEvaluatedContent(evaluated: InsertEvaluatedContent[]): Promise<EvaluatedContent[]>;
  getEvaluatedContent(contactId: string): Promise<EvaluatedContent[]>;
  getEvaluatedContentById(id: string): Promise<EvaluatedContent | undefined>;
  getEvaluatedContentByIds(ids: string[]): Promise<EvaluatedContent[]>;
  
  // Message Drafts
  createMessageDraft(draft: InsertMessageDraft): Promise<MessageDraft>;
  createMessageDrafts(drafts: InsertMessageDraft[]): Promise<MessageDraft[]>;
  getMessageDrafts(status?: string): Promise<MessageDraftWithDetails[]>;
  getMessageDraftById(id: string): Promise<MessageDraftWithDetails | undefined>;
  getMessageDraft(id: string, userId: string): Promise<MessageDraftWithDetails | undefined>;
  getApprovedMessageDrafts(): Promise<MessageDraftWithDetails[]>;
  updateMessageDraftStatus(id: string, status: string, userId: string, adminComments?: string): Promise<MessageDraft>;
  editMessageDraft(id: string, updates: { emailDraft?: string; smsDraft?: string; subjectLine1?: string; subjectLine2?: string; subjectLine3?: string }, userId: string): Promise<MessageDraft>;
  
  // Content Deliveries
  createContentDelivery(delivery: InsertContentDelivery): Promise<ContentDelivery>;
  getContentDeliveriesByDraft(messageDraftId: string): Promise<ContentDelivery[]>;
  getAllContentDeliveries(userId: string, filters?: { status?: string; channel?: 'email' | 'sms'; limit?: number }): Promise<ContentDelivery[]>;
  findContentDeliveryByExternalId(externalId: string): Promise<ContentDelivery | undefined>;
  updateContentDeliveryStatus(id: string, status: string): Promise<void>;
  createDeliveryError(error: {
    messageDraftId: string;
    contactId: string;
    errorType: string;
    errorMessage: string;
    attemptNumber: number;
  }): Promise<void>;
  
  // Message Analytics
  createMessageAnalytics(analytics: InsertMessageAnalytics): Promise<MessageAnalytics>;
  getMessageAnalyticsById(id: string): Promise<MessageAnalytics | undefined>;
  getMessageAnalyticsByDeliveryId(deliveryId: string): Promise<MessageAnalytics | undefined>;
  updateMessageAnalytics(id: string, updates: Partial<MessageAnalytics>): Promise<void>;
  
  // Engagement Logs
  createEngagementLog(log: InsertEngagementLog): Promise<EngagementLog>;
  getEngagementLogs(contactId?: string): Promise<EngagementLog[]>;
  getEngagementLogsByContact(contactId: string): Promise<EngagementLog[]>;
  
  // Helper methods
  getContactById(id: string): Promise<Contact | undefined>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserSettings(id: string, settings: Partial<User>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserConsent(id: string, consent: { smsConsentGiven: boolean; smsConsentDate: Date; smsConsentIpAddress: string; phoneNumber?: string; firstName?: string; lastName?: string }): Promise<User> {
    const updateData: any = {
      smsConsentGiven: consent.smsConsentGiven,
      smsConsentDate: consent.smsConsentDate,
      smsConsentIpAddress: consent.smsConsentIpAddress,
      updatedAt: new Date(),
    };
    
    if (consent.phoneNumber) {
      updateData.phoneNumber = consent.phoneNumber;
    }
    if (consent.firstName) {
      updateData.firstName = consent.firstName;
    }
    if (consent.lastName) {
      updateData.lastName = consent.lastName;
    }

    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  // Admin operations
  async getAllUsers(limit = 50, offset = 0, search?: string): Promise<{ users: User[]; total: number }> {
    let baseQuery = db.select().from(users);
    let countQuery = db.select({ count: count() }).from(users);

    if (search) {
      const searchCondition = or(
        sql`${users.firstName} ILIKE ${`%${search}%`}`,
        sql`${users.lastName} ILIKE ${`%${search}%`}`,
        sql`${users.email} ILIKE ${`%${search}%`}`
      );
      baseQuery = baseQuery.where(searchCondition);
      countQuery = countQuery.where(searchCondition);
    }

    const [usersList, totalCount] = await Promise.all([
      baseQuery
        .orderBy(desc(users.createdAt))
        .limit(limit)
        .offset(offset),
      countQuery
    ]);

    return {
      users: usersList,
      total: totalCount[0].count
    };
  }

  async getUserStats(): Promise<{ totalUsers: number; newUsersThisMonth: number; smsConsentRate: number }> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [totalUsers, newUsersThisMonth, usersWithConsent] = await Promise.all([
      db.select({ count: count() }).from(users),
      db.select({ count: count() }).from(users).where(gte(users.createdAt, startOfMonth)),
      db.select({ count: count() }).from(users).where(eq(users.smsConsentGiven, true))
    ]);

    const total = totalUsers[0].count;
    const consentRate = total > 0 ? (usersWithConsent[0].count / total) * 100 : 0;

    return {
      totalUsers: total,
      newUsersThisMonth: newUsersThisMonth[0].count,
      smsConsentRate: Math.round(consentRate * 100) / 100
    };
  }

  async getUserActivity(userId: string): Promise<any[]> {
    // Get user's contact and reminder activity
    const activity = await db.select({
      type: sql<string>`'contact_created'`,
      createdAt: contacts.createdAt,
      details: sql<string>`'Contact: ' || ${contacts.fullName}`
    })
    .from(contacts)
    .where(eq(contacts.userId, userId))
    .union(
      db.select({
        type: sql<string>`'reminder_created'`,
        createdAt: reminders.createdAt,
        details: sql<string>`'Reminder for: ' || ${contacts.fullName}`
      })
      .from(reminders)
      .leftJoin(contacts, eq(reminders.contactId, contacts.id))
      .where(eq(reminders.userId, userId))
    )
    .orderBy(desc(sql`created_at`))
    .limit(20);

    return activity;
  }

  // Contact operations
  async getContacts(userId: string, search?: string, tags?: string[]): Promise<ContactWithStats[]> {
    let query = db
      .select({
        id: contacts.id,
        userId: contacts.userId,
        fullName: contacts.fullName,
        email: contacts.email,
        phone: contacts.phone,
        company: contacts.company,
        domain: contacts.domain,
        linkedinUrl: contacts.linkedinUrl,
        website: contacts.website,
        contactSource: contacts.contactSource,
        relationshipNature: contacts.relationshipNature,
        importanceReason: contacts.importanceReason,
        likes: contacts.likes,
        demographics: contacts.demographics,
        birthday: contacts.birthday,
        tags: contacts.tags,
        notesEncrypted: contacts.notesEncrypted,
        createdAt: contacts.createdAt,
        updatedAt: contacts.updatedAt,
        lastContactedAt: sql<Date | null>`(
          SELECT MAX(interactions.at)
          FROM interactions
          WHERE interactions.contact_id = contacts.id
          AND interactions.type = 'reached_out'
        )`.as("lastContactedAt"),
        upcomingReminderAt: sql<Date | null>`(
          SELECT MIN(reminder_occurrences.due_at)
          FROM reminder_occurrences
          JOIN reminders ON reminders.id = reminder_occurrences.reminder_id
          WHERE reminders.contact_id = contacts.id
          AND reminder_occurrences.state = 'pending'
          AND reminders.status = 'active'
        )`.as("upcomingReminderAt"),
      })
      .from(contacts)
      .where(eq(contacts.userId, userId));

    if (search) {
      query = query.where(
        or(
          sql`${contacts.fullName} ILIKE ${`%${search}%`}`,
          sql`${contacts.email} ILIKE ${`%${search}%`}`,
        )
      );
    }

    if (tags && tags.length > 0) {
      query = query.where(sql`${contacts.tags} && ${tags}`);
    }

    const results = await query.orderBy(asc(contacts.fullName));
    return results;
  }

  async getContact(id: string, userId: string): Promise<Contact | undefined> {
    const [contact] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)));
    
    if (contact && contact.notesEncrypted) {
      // Decrypt notes for display
      try {
        const decryptedNotes = decrypt(contact.notesEncrypted);
        return { ...contact, notes: decryptedNotes } as any;
      } catch (error) {
        console.error("Failed to decrypt contact notes:", error);
      }
    }
    
    return contact;
  }

  async getContactById(id: string): Promise<Contact | undefined> {
    const [contact] = await db
      .select()
      .from(contacts)
      .where(eq(contacts.id, id));
    return contact;
  }

  async createContact(contactData: InsertContact & { notes?: string }): Promise<Contact> {
    const { notes, ...contact } = contactData;
    let notesEncrypted: string | undefined;

    if (notes) {
      notesEncrypted = encrypt(notes);
    }

    const [newContact] = await db
      .insert(contacts)
      .values({ ...contact, notesEncrypted } as any)
      .returning();
    
    return newContact;
  }

  async updateContact(id: string, userId: string, updates: Partial<InsertContact & { notes?: string }>): Promise<Contact> {
    const { notes, ...contactUpdates } = updates;
    let updateData = { ...contactUpdates, updatedAt: new Date() };

    if (notes !== undefined) {
      (updateData as any).notesEncrypted = notes ? encrypt(notes) : null;
    }

    const [contact] = await db
      .update(contacts)
      .set(updateData)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning();
    
    return contact;
  }

  async deleteContact(id: string, userId: string): Promise<void> {
    await db
      .delete(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)));
  }

  async bulkImportContacts(userId: string, contactsToImport: Omit<InsertContact, 'userId'>[]): Promise<{ 
    added: number; 
    skipped: number; 
    errors: { row: number; error: string }[] 
  }> {
    const results = { added: 0, skipped: 0, errors: [] as { row: number; error: string }[] };
    
    // Get existing contacts for this user
    const existingContacts = await db
      .select({ domain: contacts.domain, linkedinUrl: contacts.linkedinUrl })
      .from(contacts)
      .where(eq(contacts.userId, userId));
    
    // Create sets for fast lookup
    const existingDomains = new Set(
      existingContacts
        .map(c => c.domain?.toLowerCase())
        .filter(Boolean)
    );
    const existingLinkedInUrls = new Set(
      existingContacts
        .map(c => c.linkedinUrl?.toLowerCase())
        .filter(Boolean)
    );
    
    // Process each contact
    for (let i = 0; i < contactsToImport.length; i++) {
      const contactData = contactsToImport[i];
      
      try {
        // Check for duplicates
        const isDuplicate = 
          (contactData.domain && existingDomains.has(contactData.domain.toLowerCase())) ||
          (contactData.linkedinUrl && existingLinkedInUrls.has(contactData.linkedinUrl.toLowerCase()));
        
        if (isDuplicate) {
          results.skipped++;
          continue;
        }
        
        // Insert the contact
        await db.insert(contacts).values({
          ...contactData,
          userId,
        });
        
        // Add to existing sets to prevent duplicates within the same batch
        if (contactData.domain) {
          existingDomains.add(contactData.domain.toLowerCase());
        }
        if (contactData.linkedinUrl) {
          existingLinkedInUrls.add(contactData.linkedinUrl.toLowerCase());
        }
        
        results.added++;
      } catch (error) {
        results.errors.push({ 
          row: i + 1, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }
    
    return results;
  }

  // Reminder operations
  async getReminders(userId: string, status: string = "active"): Promise<ReminderWithDetails[]> {
    const results = await db
      .select()
      .from(reminders)
      .leftJoin(contacts, eq(reminders.contactId, contacts.id))
      .leftJoin(
        reminderOccurrences,
        and(
          eq(reminderOccurrences.reminderId, reminders.id),
          eq(reminderOccurrences.state, "pending")
        )
      )
      .where(
        and(
          eq(reminders.userId, userId),
          eq(reminders.status, status as any)
        )
      )
      .orderBy(desc(reminders.createdAt));

    return results.map(({ reminders: reminder, contacts: contact, reminder_occurrences: occurrence }) => ({
      ...reminder,
      contact: contact!,
      nextOccurrence: occurrence || undefined,
    }));
  }

  async getReminder(id: string, userId: string): Promise<ReminderWithDetails | undefined> {
    const [result] = await db
      .select()
      .from(reminders)
      .leftJoin(contacts, eq(reminders.contactId, contacts.id))
      .leftJoin(
        reminderOccurrences,
        and(
          eq(reminderOccurrences.reminderId, reminders.id),
          eq(reminderOccurrences.state, "pending")
        )
      )
      .where(
        and(eq(reminders.id, id), eq(reminders.userId, userId))
      );

    if (!result) return undefined;

    return {
      ...result.reminders,
      contact: result.contacts!,
      nextOccurrence: result.reminder_occurrences || undefined,
    };
  }

  async createReminder(reminder: InsertReminder): Promise<Reminder> {
    const [newReminder] = await db
      .insert(reminders)
      .values(reminder)
      .returning();
    
    return newReminder;
  }

  async updateReminder(id: string, userId: string, updates: Partial<InsertReminder>): Promise<Reminder> {
    const [reminder] = await db
      .update(reminders)
      .set({ ...updates, updatedAt: new Date() })
      .where(and(eq(reminders.id, id), eq(reminders.userId, userId)))
      .returning();
    
    return reminder;
  }

  async deleteReminder(id: string, userId: string): Promise<void> {
    await db
      .delete(reminders)
      .where(and(eq(reminders.id, id), eq(reminders.userId, userId)));
  }

  // Reminder occurrence operations
  async getUpcomingOccurrences(userId: string, limit: number = 10): Promise<(ReminderOccurrence & { contact: Contact, reminder: Reminder })[]> {
    const results = await db
      .select()
      .from(reminderOccurrences)
      .innerJoin(reminders, eq(reminderOccurrences.reminderId, reminders.id))
      .innerJoin(contacts, eq(reminders.contactId, contacts.id))
      .where(
        and(
          eq(reminders.userId, userId),
          eq(reminderOccurrences.state, "pending"),
          eq(reminders.status, "active")
        )
      )
      .orderBy(asc(reminderOccurrences.dueAt))
      .limit(limit);

    return results.map(({ reminder_occurrences: occurrence, reminders: reminder, contacts: contact }) => ({
      ...occurrence,
      reminder,
      contact,
    }));
  }

  async getPendingOccurrences(beforeTime: Date): Promise<(ReminderOccurrence & { reminder: Reminder & { contact: Contact, user: User } })[]> {
    const results = await db
      .select()
      .from(reminderOccurrences)
      .innerJoin(reminders, eq(reminderOccurrences.reminderId, reminders.id))
      .innerJoin(contacts, eq(reminders.contactId, contacts.id))
      .innerJoin(users, eq(reminders.userId, users.id))
      .where(
        and(
          eq(reminderOccurrences.state, "pending"),
          lte(reminderOccurrences.dueAt, beforeTime),
          eq(reminders.status, "active")
        )
      )
      .orderBy(asc(reminderOccurrences.dueAt));

    return results.map(({ reminder_occurrences: occurrence, reminders: reminder, contacts: contact, users: user }) => ({
      ...occurrence,
      reminder: {
        ...reminder,
        contact,
        user,
      },
    }));
  }

  async createOccurrences(occurrences: Omit<ReminderOccurrence, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<void> {
    if (occurrences.length === 0) return;
    
    await db.insert(reminderOccurrences).values(occurrences).onConflictDoNothing();
  }

  async updateOccurrenceState(id: string, state: string, error?: string): Promise<void> {
    await db
      .update(reminderOccurrences)
      .set({
        state: state as any,
        lastError: error || null,
        updatedAt: new Date(),
      })
      .where(eq(reminderOccurrences.id, id));
  }

  // Delivery operations
  async createDelivery(delivery: Omit<Delivery, 'id' | 'createdAt'>): Promise<Delivery> {
    const [newDelivery] = await db
      .insert(deliveries)
      .values(delivery)
      .returning();
    
    return newDelivery;
  }

  async createContentDelivery(delivery: InsertContentDelivery): Promise<ContentDelivery> {
    const [newDelivery] = await db
      .insert(contentDeliveries)
      .values(delivery)
      .returning();
    return newDelivery;
  }

  async getDeliveriesByDraft(messageDraftId: string): Promise<ContentDelivery[]> {
    return await db
      .select()
      .from(contentDeliveries)
      .where(eq(contentDeliveries.messageDraftId, messageDraftId));
  }

  async getDeliveriesByContact(contactId: string): Promise<ContentDelivery[]> {
    return await db
      .select()
      .from(contentDeliveries)
      .where(eq(contentDeliveries.contactId, contactId))
      .orderBy(desc(contentDeliveries.createdAt));
  }

  async updateContentDeliveryStatus(id: string, status: string): Promise<ContentDelivery> {
    const [updated] = await db
      .update(contentDeliveries)
      .set({ status })
      .where(eq(contentDeliveries.id, id))
      .returning();
    return updated;
  }

  async createDeliveryError(error: {
    messageDraftId: string;
    contactId: string;
    errorType: string;
    errorMessage: string;
    attemptNumber: number;
  }): Promise<void> {
    console.log('[Storage] Logging delivery error:', error);
    // For now, log to console. In production, this could be a separate table
    // or integrated with a logging service like Sentry
    // We can add a delivery_errors table in a future migration if needed
  }

  // Interaction operations
  async getInteractions(userId: string, contactId?: string, limit: number = 50): Promise<InteractionWithDetails[]> {
    let query = db
      .select()
      .from(interactions)
      .innerJoin(contacts, eq(interactions.contactId, contacts.id))
      .leftJoin(reminders, eq(interactions.reminderId, reminders.id))
      .where(eq(interactions.userId, userId));

    if (contactId) {
      query = query.where(eq(interactions.contactId, contactId));
    }

    const results = await query
      .orderBy(desc(interactions.at))
      .limit(limit);

    return results.map(({ interactions: interaction, contacts: contact, reminders: reminder }) => ({
      ...interaction,
      contact,
      reminder: reminder || undefined,
    }));
  }

  async createInteraction(interaction: InsertInteraction): Promise<Interaction> {
    const [newInteraction] = await db
      .insert(interactions)
      .values(interaction)
      .returning();
    
    return newInteraction;
  }

  // Dashboard stats
  async getDashboardStats(userId: string): Promise<{
    totalContacts: number;
    pendingReminders: number;
    thisWeekReaches: number;
    streakDays: number;
  }> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [contactsCount] = await db
      .select({ count: count() })
      .from(contacts)
      .where(eq(contacts.userId, userId));

    const [pendingCount] = await db
      .select({ count: count() })
      .from(reminderOccurrences)
      .innerJoin(reminders, eq(reminderOccurrences.reminderId, reminders.id))
      .where(
        and(
          eq(reminders.userId, userId),
          eq(reminderOccurrences.state, "pending"),
          eq(reminders.status, "active")
        )
      );

    const [weekReachesCount] = await db
      .select({ count: count() })
      .from(interactions)
      .where(
        and(
          eq(interactions.userId, userId),
          eq(interactions.type, "reached_out"),
          gte(interactions.at, weekAgo)
        )
      );

    // Calculate streak (simplified - consecutive days with interactions)
    const recentInteractions = await db
      .select({
        date: sql<string>`DATE(${interactions.at})`.as("date"),
      })
      .from(interactions)
      .where(
        and(
          eq(interactions.userId, userId),
          eq(interactions.type, "reached_out")
        )
      )
      .groupBy(sql`DATE(${interactions.at})`)
      .orderBy(desc(sql`DATE(${interactions.at})`))
      .limit(30);

    let streakDays = 0;
    let currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);

    for (const interaction of recentInteractions) {
      const interactionDate = new Date(interaction.date);
      const diffTime = currentDate.getTime() - interactionDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === streakDays) {
        streakDays++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else {
        break;
      }
    }

    return {
      totalContacts: contactsCount.count,
      pendingReminders: pendingCount.count,
      thisWeekReaches: weekReachesCount.count,
      streakDays,
    };
  }

  // Content Scout operations
  async createContentSuggestions(suggestions: InsertContentSuggestion[]): Promise<ContentSuggestion[]> {
    const results = await db
      .insert(contentSuggestions)
      .values(suggestions)
      .returning();
    return results;
  }

  async getContentSuggestions(contactId: string): Promise<ContentSuggestion[]> {
    return await db
      .select()
      .from(contentSuggestions)
      .where(eq(contentSuggestions.contactId, contactId))
      .orderBy(desc(contentSuggestions.relevanceScore));
  }

  async getContentSuggestionById(id: string): Promise<ContentSuggestion | undefined> {
    const [result] = await db
      .select()
      .from(contentSuggestions)
      .where(eq(contentSuggestions.id, id));
    return result;
  }

  async createEvaluatedContent(evaluated: InsertEvaluatedContent[]): Promise<EvaluatedContent[]> {
    const results = await db
      .insert(evaluatedContent)
      .values(evaluated)
      .returning();
    return results;
  }

  async getEvaluatedContent(contactId: string): Promise<EvaluatedContent[]> {
    return await db
      .select()
      .from(evaluatedContent)
      .where(eq(evaluatedContent.contactId, contactId))
      .orderBy(desc(evaluatedContent.createdAt));
  }

  async getEvaluatedContentById(id: string): Promise<EvaluatedContent | undefined> {
    const [result] = await db
      .select()
      .from(evaluatedContent)
      .where(eq(evaluatedContent.id, id));
    return result;
  }

  async getEvaluatedContentByIds(ids: string[]): Promise<EvaluatedContent[]> {
    if (ids.length === 0) return [];
    return await db
      .select()
      .from(evaluatedContent)
      .where(sql`${evaluatedContent.id} = ANY(${ids})`);
  }

  async createMessageDraft(draft: InsertMessageDraft): Promise<MessageDraft> {
    const [result] = await db
      .insert(messageDrafts)
      .values(draft)
      .returning();
    return result;
  }

  async createMessageDrafts(drafts: InsertMessageDraft[]): Promise<MessageDraft[]> {
    const results = await db
      .insert(messageDrafts)
      .values(drafts)
      .returning();
    return results;
  }

  async getMessageDrafts(status?: string): Promise<MessageDraftWithDetails[]> {
    const query = db
      .select({
        draft: messageDrafts,
        contact: contacts,
        evaluatedContent: evaluatedContent,
        contentSuggestion: contentSuggestions,
      })
      .from(messageDrafts)
      .innerJoin(contacts, eq(messageDrafts.contactId, contacts.id))
      .innerJoin(evaluatedContent, eq(messageDrafts.evaluatedContentId, evaluatedContent.id))
      .innerJoin(contentSuggestions, eq(evaluatedContent.contentId, contentSuggestions.id))
      .orderBy(desc(messageDrafts.createdAt));

    const results = status
      ? await query.where(eq(messageDrafts.status, status))
      : await query;

    return results.map(({ draft, contact, evaluatedContent: evalContent, contentSuggestion }) => ({
      ...draft,
      contact,
      evaluatedContent: {
        ...evalContent,
        content: contentSuggestion,
        contact,
      },
    }));
  }

  async getMessageDraftById(id: string): Promise<MessageDraftWithDetails | undefined> {
    const results = await db
      .select({
        draft: messageDrafts,
        contact: contacts,
        evaluatedContent: evaluatedContent,
        contentSuggestion: contentSuggestions,
      })
      .from(messageDrafts)
      .innerJoin(contacts, eq(messageDrafts.contactId, contacts.id))
      .innerJoin(evaluatedContent, eq(messageDrafts.evaluatedContentId, evaluatedContent.id))
      .innerJoin(contentSuggestions, eq(evaluatedContent.contentId, contentSuggestions.id))
      .where(eq(messageDrafts.id, id));

    if (results.length === 0) return undefined;

    const { draft, contact, evaluatedContent: evalContent, contentSuggestion } = results[0];
    return {
      ...draft,
      contact,
      evaluatedContent: {
        ...evalContent,
        content: contentSuggestion,
        contact,
      },
    };
  }

  async updateMessageDraftStatus(id: string, status: string, userId: string, adminComments?: string): Promise<MessageDraft> {
    const updateData: any = {
      status: status as any,
      adminComments,
      updatedAt: new Date(),
    };

    // Add audit trail fields based on status
    if (status === 'approved') {
      updateData.approvedBy = userId;
      updateData.approvedAt = new Date();
    } else if (status === 'rejected') {
      updateData.rejectedBy = userId;
      updateData.rejectedAt = new Date();
    }

    const [result] = await db
      .update(messageDrafts)
      .set(updateData)
      .where(eq(messageDrafts.id, id))
      .returning();
    return result;
  }

  async editMessageDraft(
    id: string, 
    updates: { 
      emailDraft?: string; 
      smsDraft?: string; 
      subjectLine1?: string; 
      subjectLine2?: string; 
      subjectLine3?: string 
    }, 
    userId: string
  ): Promise<MessageDraft> {
    const [result] = await db
      .update(messageDrafts)
      .set({
        ...updates,
        editedBy: userId,
        editedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(messageDrafts.id, id))
      .returning();
    return result;
  }

  async createEngagementLog(log: InsertEngagementLog): Promise<EngagementLog> {
    const [result] = await db
      .insert(engagementLogs)
      .values(log)
      .returning();
    return result;
  }

  async getEngagementLogs(contactId?: string): Promise<EngagementLog[]> {
    const query = db
      .select()
      .from(engagementLogs)
      .orderBy(desc(engagementLogs.createdAt));

    return contactId
      ? await query.where(eq(engagementLogs.contactId, contactId))
      : await query;
  }

  async getEngagementLogsByContact(contactId: string): Promise<EngagementLog[]> {
    return await db
      .select()
      .from(engagementLogs)
      .where(eq(engagementLogs.contactId, contactId))
      .orderBy(desc(engagementLogs.createdAt));
  }

  async getMessageDraft(id: string, userId: string): Promise<MessageDraftWithDetails | undefined> {
    const results = await db
      .select({
        draft: messageDrafts,
        contact: contacts,
        evaluatedContent: evaluatedContent,
        contentSuggestion: contentSuggestions,
      })
      .from(messageDrafts)
      .innerJoin(contacts, eq(messageDrafts.contactId, contacts.id))
      .innerJoin(evaluatedContent, eq(messageDrafts.evaluatedContentId, evaluatedContent.id))
      .innerJoin(contentSuggestions, eq(evaluatedContent.contentId, contentSuggestions.id))
      .where(and(eq(messageDrafts.id, id), eq(contacts.userId, userId)));

    if (results.length === 0) return undefined;

    const { draft, contact, evaluatedContent: evalContent, contentSuggestion } = results[0];
    return {
      ...draft,
      contact,
      evaluatedContent: {
        ...evalContent,
        content: contentSuggestion,
        contact,
      },
    };
  }

  async getApprovedMessageDrafts(): Promise<MessageDraftWithDetails[]> {
    const results = await db
      .select({
        draft: messageDrafts,
        contact: contacts,
        evaluatedContent: evaluatedContent,
        contentSuggestion: contentSuggestions,
      })
      .from(messageDrafts)
      .innerJoin(contacts, eq(messageDrafts.contactId, contacts.id))
      .innerJoin(evaluatedContent, eq(messageDrafts.evaluatedContentId, evaluatedContent.id))
      .innerJoin(contentSuggestions, eq(evaluatedContent.contentId, contentSuggestions.id))
      .where(eq(messageDrafts.status, 'approved'))
      .orderBy(desc(messageDrafts.approvedAt));

    return results.map(({ draft, contact, evaluatedContent: evalContent, contentSuggestion }) => ({
      ...draft,
      contact,
      evaluatedContent: {
        ...evalContent,
        content: contentSuggestion,
        contact,
      },
    }));
  }

  async createContentDelivery(delivery: InsertContentDelivery): Promise<ContentDelivery> {
    const [result] = await db
      .insert(contentDeliveries)
      .values(delivery)
      .returning();
    return result;
  }

  async getContentDeliveriesByDraft(messageDraftId: string): Promise<ContentDelivery[]> {
    return await db
      .select()
      .from(contentDeliveries)
      .where(eq(contentDeliveries.messageDraftId, messageDraftId))
      .orderBy(desc(contentDeliveries.createdAt));
  }

  async getAllContentDeliveries(userId: string, filters?: { status?: string; channel?: 'email' | 'sms'; limit?: number }): Promise<ContentDelivery[]> {
    let query = db
      .select({
        delivery: contentDeliveries,
      })
      .from(contentDeliveries)
      .innerJoin(messageDrafts, eq(contentDeliveries.messageDraftId, messageDrafts.id))
      .innerJoin(contacts, eq(messageDrafts.contactId, contacts.id))
      .where(eq(contacts.userId, userId))
      .orderBy(desc(contentDeliveries.createdAt));

    if (filters?.status) {
      query = query.where(eq(contentDeliveries.status, filters.status as any));
    }

    if (filters?.channel) {
      query = query.where(eq(contentDeliveries.channel, filters.channel));
    }

    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const results = await query;
    return results.map(r => r.delivery);
  }

  async createDeliveryError(error: {
    messageDraftId: string;
    contactId: string;
    errorType: string;
    errorMessage: string;
    attemptNumber: number;
  }): Promise<void> {
    // Log the error to engagement logs for tracking
    await this.createEngagementLog({
      contactId: error.contactId,
      eventType: 'delivery_error',
      metadata: {
        messageDraftId: error.messageDraftId,
        errorType: error.errorType,
        errorMessage: error.errorMessage,
        attemptNumber: error.attemptNumber,
      },
    });
  }

  async findContentDeliveryByExternalId(externalId: string): Promise<ContentDelivery | undefined> {
    const [delivery] = await db
      .select()
      .from(contentDeliveries)
      .where(eq(contentDeliveries.externalId, externalId));
    return delivery;
  }

  async updateContentDeliveryStatus(id: string, status: string): Promise<void> {
    await db
      .update(contentDeliveries)
      .set({ 
        status: status as any,
        updatedAt: new Date(),
      })
      .where(eq(contentDeliveries.id, id));
  }

  // Message Analytics methods
  async createMessageAnalytics(analytics: InsertMessageAnalytics): Promise<MessageAnalytics> {
    const [result] = await db
      .insert(messageAnalytics)
      .values(analytics)
      .returning();
    return result;
  }

  async getMessageAnalyticsById(id: string): Promise<MessageAnalytics | undefined> {
    const [result] = await db
      .select()
      .from(messageAnalytics)
      .where(eq(messageAnalytics.id, id));
    return result;
  }

  async getMessageAnalyticsByDeliveryId(deliveryId: string): Promise<MessageAnalytics | undefined> {
    const [result] = await db
      .select()
      .from(messageAnalytics)
      .where(eq(messageAnalytics.deliveryId, deliveryId));
    return result;
  }

  async updateMessageAnalytics(id: string, updates: Partial<MessageAnalytics>): Promise<void> {
    await db
      .update(messageAnalytics)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(messageAnalytics.id, id));
  }
}

export const storage = new DatabaseStorage();
