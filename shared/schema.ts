import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  boolean,
  integer,
  date,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Enums
export const scheduleTypeEnum = pgEnum("schedule_type", ["specific", "cadence"]);
export const cadenceUnitEnum = pgEnum("cadence_unit", ["days", "weeks", "months"]);
export const reminderStatusEnum = pgEnum("reminder_status", ["active", "paused", "archived"]);
export const occurrenceStateEnum = pgEnum("occurrence_state", ["pending", "queued", "sent", "failed", "skipped"]);
export const deliveryChannelEnum = pgEnum("delivery_channel", ["email", "sms"]);
export const deliveryStatusEnum = pgEnum("delivery_status", ["success", "failed"]);
export const aiToneEnum = pgEnum("ai_tone", ["friendly", "professional"]);
export const aiLengthEnum = pgEnum("ai_length", ["short", "medium"]);
export const templateTypeEnum = pgEnum("template_type", ["fast", "advanced"]);

// Users table (required for Replit Auth)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  phoneNumber: varchar("phone_number"),
  timezone: varchar("timezone").default("America/Los_Angeles"),
  defaultNotifyEmail: boolean("default_notify_email").default(true),
  defaultNotifySms: boolean("default_notify_sms").default(false),
  defaultReminderHour: integer("default_reminder_hour").default(9),
  quietHoursStart: varchar("quiet_hours_start").default("21:00"),
  quietHoursEnd: varchar("quiet_hours_end").default("07:00"),
  aiTone: aiToneEnum("ai_tone").default("friendly"),
  aiLength: aiLengthEnum("ai_length").default("short"),
  smsConsentGiven: boolean("sms_consent_given").default(false),
  smsConsentDate: timestamp("sms_consent_date"),
  smsConsentIpAddress: varchar("sms_consent_ip_address"),
  hasCompletedTour: boolean("has_completed_tour").default(false),
  tourCompletedAt: timestamp("tour_completed_at"),
  lastSeenFeature: varchar("last_seen_feature"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Contacts table
export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  relationshipNature: text("relationship_nature"),
  importanceReason: text("importance_reason"),
  likes: text("likes"),
  demographics: text("demographics"),
  birthday: date("birthday"),
  tags: text("tags").array().default(sql`ARRAY[]::text[]`),
  notesEncrypted: text("notes_encrypted"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("contacts_user_id_idx").on(table.userId),
  index("contacts_full_name_idx").on(table.fullName),
  index("contacts_tags_idx").using("gin", table.tags),
]);

// Reminders table
export const reminders = pgTable("reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  scheduleType: scheduleTypeEnum("schedule_type").notNull(),
  specificAt: timestamp("specific_at"),
  cadenceEveryValue: integer("cadence_every_value"),
  cadenceEveryUnit: cadenceUnitEnum("cadence_every_unit"),
  cadenceTotalRepeats: integer("cadence_total_repeats"),
  reasonOverride: text("reason_override"),
  notifyEmail: boolean("notify_email").default(true),
  notifySms: boolean("notify_sms").default(false),
  status: reminderStatusEnum("status").default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("reminders_user_id_idx").on(table.userId),
  index("reminders_contact_id_idx").on(table.contactId),
  index("reminders_status_idx").on(table.status),
]);

// Reminder occurrences table
export const reminderOccurrences = pgTable("reminder_occurrences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  reminderId: varchar("reminder_id").notNull().references(() => reminders.id, { onDelete: "cascade" }),
  dueAt: timestamp("due_at").notNull(),
  state: occurrenceStateEnum("state").default("pending"),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("occurrences_due_at_state_idx").on(table.dueAt, table.state),
  index("occurrences_reminder_id_idx").on(table.reminderId),
]);

// Deliveries table
export const deliveries = pgTable("deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  occurrenceId: varchar("occurrence_id").notNull().references(() => reminderOccurrences.id, { onDelete: "cascade" }),
  channel: deliveryChannelEnum("channel").notNull(),
  sentAt: timestamp("sent_at").notNull(),
  status: deliveryStatusEnum("status").notNull(),
  providerMessageId: text("provider_message_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Interactions table
export const interactions = pgTable("interactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  reminderId: varchar("reminder_id").references(() => reminders.id),
  type: text("type").notNull(),
  note: text("note"),
  at: timestamp("at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("interactions_user_id_idx").on(table.userId),
  index("interactions_contact_id_idx").on(table.contactId),
  index("interactions_at_idx").on(table.at),
]);

// Templates table
export const templates = pgTable("templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  templateType: templateTypeEnum("template_type").notNull(),
  contactPattern: jsonb("contact_pattern"),
  categories: text("categories").array().default(sql`ARRAY[]::text[]`),
  customNotes: text("custom_notes"),
  notifyEmail: boolean("notify_email").default(true),
  notifySms: boolean("notify_sms").default(false),
  advancedConfig: jsonb("advanced_config"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("templates_user_id_idx").on(table.userId),
  index("templates_name_idx").on(table.name),
]);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  contacts: many(contacts),
  reminders: many(reminders),
  interactions: many(interactions),
  templates: many(templates),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  user: one(users, {
    fields: [contacts.userId],
    references: [users.id],
  }),
  reminders: many(reminders),
  interactions: many(interactions),
}));

export const remindersRelations = relations(reminders, ({ one, many }) => ({
  user: one(users, {
    fields: [reminders.userId],
    references: [users.id],
  }),
  contact: one(contacts, {
    fields: [reminders.contactId],
    references: [contacts.id],
  }),
  occurrences: many(reminderOccurrences),
}));

export const reminderOccurrencesRelations = relations(reminderOccurrences, ({ one, many }) => ({
  reminder: one(reminders, {
    fields: [reminderOccurrences.reminderId],
    references: [reminders.id],
  }),
  deliveries: many(deliveries),
}));

export const deliveriesRelations = relations(deliveries, ({ one }) => ({
  occurrence: one(reminderOccurrences, {
    fields: [deliveries.occurrenceId],
    references: [reminderOccurrences.id],
  }),
}));

export const interactionsRelations = relations(interactions, ({ one }) => ({
  user: one(users, {
    fields: [interactions.userId],
    references: [users.id],
  }),
  contact: one(contacts, {
    fields: [interactions.contactId],
    references: [contacts.id],
  }),
  reminder: one(reminders, {
    fields: [interactions.reminderId],
    references: [reminders.id],
  }),
}));

export const templatesRelations = relations(templates, ({ one }) => ({
  user: one(users, {
    fields: [templates.userId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  notesEncrypted: true,
}).extend({
  notes: z.string().optional(),
});

export const insertReminderSchema = createInsertSchema(reminders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertInteractionSchema = createInsertSchema(interactions).omit({
  id: true,
  createdAt: true,
});

export const insertTemplateSchema = createInsertSchema(templates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertReminder = z.infer<typeof insertReminderSchema>;
export type Reminder = typeof reminders.$inferSelect;
export type ReminderOccurrence = typeof reminderOccurrences.$inferSelect;
export type Delivery = typeof deliveries.$inferSelect;
export type InsertInteraction = z.infer<typeof insertInteractionSchema>;
export type Interaction = typeof interactions.$inferSelect;
export type InsertTemplate = z.infer<typeof insertTemplateSchema>;
export type Template = typeof templates.$inferSelect;

// Extended types for API responses
export type ContactWithStats = Contact & {
  lastContactedAt?: Date;
  upcomingReminderAt?: Date;
};

export type ReminderWithDetails = Reminder & {
  contact: Contact;
  nextOccurrence?: ReminderOccurrence;
};

export type InteractionWithDetails = Interaction & {
  contact: Contact;
  reminder?: Reminder;
};
