import {
  users,
  contacts,
  reminders,
  reminderOccurrences,
  deliveries,
  interactions,
  templates,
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
  type Template,
  type InsertTemplate,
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

  // Reminder operations
  getReminders(userId: string, status?: string): Promise<ReminderWithDetails[]>;
  getReminder(id: string, userId: string): Promise<ReminderWithDetails | undefined>;
  createReminder(reminder: InsertReminder): Promise<Reminder>;
  updateReminder(id: string, userId: string, updates: Partial<InsertReminder>): Promise<Reminder>;
  deleteReminder(id: string, userId: string): Promise<void>;
  getActiveReminders(): Promise<ReminderWithDetails[]>;
  updateReminderStatus(id: string, status: 'active' | 'paused' | 'archived'): Promise<void>;

  // Reminder occurrence operations
  getUpcomingOccurrences(userId: string, limit?: number): Promise<(ReminderOccurrence & { contact: Contact, reminder: Reminder })[]>;
  getPendingOccurrences(beforeTime: Date): Promise<(ReminderOccurrence & { reminder: Reminder & { contact: Contact, user: User } })[]>;
  createOccurrences(occurrences: Omit<ReminderOccurrence, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<void>;
  updateOccurrenceState(id: string, state: string, error?: string): Promise<void>;

  // Delivery operations
  createDelivery(delivery: Omit<Delivery, 'id' | 'createdAt'>): Promise<Delivery>;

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

  // Template operations
  getTemplates(userId: string): Promise<Template[]>;
  getTemplate(id: string, userId: string): Promise<Template | undefined>;
  createTemplate(template: InsertTemplate): Promise<Template>;
  updateTemplate(id: string, userId: string, updates: Partial<InsertTemplate>): Promise<Template>;
  deleteTemplate(id: string, userId: string): Promise<void>;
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

  async getActiveReminders(): Promise<ReminderWithDetails[]> {
    const results = await db
      .select()
      .from(reminders)
      .leftJoin(contacts, eq(reminders.contactId, contacts.id))
      .leftJoin(users, eq(reminders.userId, users.id))
      .leftJoin(
        reminderOccurrences,
        and(
          eq(reminders.id, reminderOccurrences.reminderId),
          eq(reminderOccurrences.state, "pending")
        )
      )
      .where(eq(reminders.status, "active"))
      .orderBy(asc(reminderOccurrences.dueAt));

    return results.map(({ reminders: reminder, contacts: contact, reminder_occurrences: occurrence, users: user }) => ({
      ...reminder,
      contact: contact!,
      user: user!,
      nextOccurrence: occurrence || undefined,
    }));
  }

  async updateReminderStatus(id: string, status: 'active' | 'paused' | 'archived'): Promise<void> {
    await db
      .update(reminders)
      .set({ status, updatedAt: new Date() })
      .where(eq(reminders.id, id));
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

  // Template operations
  async getTemplates(userId: string): Promise<Template[]> {
    return await db
      .select()
      .from(templates)
      .where(eq(templates.userId, userId))
      .orderBy(desc(templates.createdAt));
  }

  async getTemplate(id: string, userId: string): Promise<Template | undefined> {
    const [template] = await db
      .select()
      .from(templates)
      .where(and(eq(templates.id, id), eq(templates.userId, userId)));
    return template;
  }

  async createTemplate(template: InsertTemplate): Promise<Template> {
    const [newTemplate] = await db
      .insert(templates)
      .values(template)
      .returning();
    return newTemplate;
  }

  async updateTemplate(id: string, userId: string, updates: Partial<InsertTemplate>): Promise<Template> {
    const [updatedTemplate] = await db
      .update(templates)
      .set({ ...updates, updatedAt: new Date() })
      .where(and(eq(templates.id, id), eq(templates.userId, userId)))
      .returning();
    return updatedTemplate;
  }

  async deleteTemplate(id: string, userId: string): Promise<void> {
    await db
      .delete(templates)
      .where(and(eq(templates.id, id), eq(templates.userId, userId)));
  }

  // Additional methods for reminder lifecycle management
  async getPendingOccurrencesByReminder(reminderId: string): Promise<ReminderOccurrence[]> {
    return await db
      .select()
      .from(reminderOccurrences)
      .where(and(
        eq(reminderOccurrences.reminderId, reminderId),
        eq(reminderOccurrences.state, 'pending')
      ));
  }

  async getFutureOccurrencesByReminder(reminderId: string): Promise<ReminderOccurrence[]> {
    const now = new Date();
    return await db
      .select()
      .from(reminderOccurrences)
      .where(and(
        eq(reminderOccurrences.reminderId, reminderId),
        sql`${reminderOccurrences.dueAt} > ${now}`
      ));
  }

  async getAllOccurrencesByReminder(reminderId: string): Promise<ReminderOccurrence[]> {
    return await db
      .select()
      .from(reminderOccurrences)
      .where(eq(reminderOccurrences.reminderId, reminderId))
      .orderBy(asc(reminderOccurrences.dueAt));
  }

  async getRecentlyDeliveredReminders(): Promise<Reminder[]> {
    // Get reminders that have had occurrences marked as 'sent' in the last hour
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);

    return await db
      .selectDistinct({
        id: reminders.id,
        userId: reminders.userId,
        contactId: reminders.contactId,
        scheduleType: reminders.scheduleType,
        specificAt: reminders.specificAt,
        cadenceEveryValue: reminders.cadenceEveryValue,
        cadenceEveryUnit: reminders.cadenceEveryUnit,
        cadenceTotalRepeats: reminders.cadenceTotalRepeats,
        reasonOverride: reminders.reasonOverride,
        notifyEmail: reminders.notifyEmail,
        notifySms: reminders.notifySms,
        status: reminders.status,
        createdAt: reminders.createdAt,
        updatedAt: reminders.updatedAt,
      })
      .from(reminders)
      .innerJoin(reminderOccurrences, eq(reminders.id, reminderOccurrences.reminderId))
      .where(and(
        eq(reminderOccurrences.state, 'sent'),
        sql`${reminderOccurrences.updatedAt} > ${oneHourAgo}`,
        eq(reminders.status, 'active')
      ));
  }

  async getReminderForSystem(reminderId: string): Promise<ReminderWithDetails | undefined> {
    // System method to get reminder without user filtering for lifecycle management
    const [result] = await db
      .select({
        id: reminders.id,
        userId: reminders.userId,
        contactId: reminders.contactId,
        scheduleType: reminders.scheduleType,
        specificAt: reminders.specificAt,
        cadenceEveryValue: reminders.cadenceEveryValue,
        cadenceEveryUnit: reminders.cadenceEveryUnit,
        cadenceTotalRepeats: reminders.cadenceTotalRepeats,
        reasonOverride: reminders.reasonOverride,
        notifyEmail: reminders.notifyEmail,
        notifySms: reminders.notifySms,
        status: reminders.status,
        createdAt: reminders.createdAt,
        updatedAt: reminders.updatedAt,
        contact: {
          id: contacts.id,
          fullName: contacts.fullName,
          importanceReason: contacts.importanceReason,
          relationshipNature: contacts.relationshipNature,
        },
        user: {
          id: users.id,
          email: users.email,
          timezone: users.timezone,
        },
      })
      .from(reminders)
      .innerJoin(contacts, eq(reminders.contactId, contacts.id))
      .innerJoin(users, eq(reminders.userId, users.id))
      .where(eq(reminders.id, reminderId));

    if (!result) {
      throw new Error(`Reminder with ID ${reminderId} not found`);
    }

    return result;
  }
}

export const storage = new DatabaseStorage();
