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
export const contactSourceEnum = pgEnum("contact_source", ["manual", "imported", "content_scout"]);
export const messageDraftStatusEnum = pgEnum("message_draft_status", ["draft", "approved", "rejected"]);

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
  aiTone: aiToneEnum("ai_tone").default("friendly"),
  aiLength: aiLengthEnum("ai_length").default("short"),
  smsConsentGiven: boolean("sms_consent_given").default(false),
  smsConsentDate: timestamp("sms_consent_date"),
  smsConsentIpAddress: varchar("sms_consent_ip_address"),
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
  company: text("company"),
  domain: text("domain"),
  linkedinUrl: text("linkedin_url"),
  website: text("website"),
  contactSource: contactSourceEnum("contact_source").default("manual"),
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
  index("contacts_domain_idx").on(table.domain),
  index("contacts_linkedin_idx").on(table.linkedinUrl),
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

// Content Scout Tables

// Content Suggestions table
export const contentSuggestions = pgTable("content_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  url: text("url").notNull(),
  summary: text("summary"),
  relevanceScore: integer("relevance_score"),
  sourceDate: timestamp("source_date"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("content_suggestions_contact_id_idx").on(table.contactId),
]);

// Evaluated Content table
export const evaluatedContent = pgTable("evaluated_content", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  contentId: varchar("content_id").notNull().references(() => contentSuggestions.id, { onDelete: "cascade" }),
  insightSummary: text("insight_summary").notNull(),
  strategicValueExplanation: text("strategic_value_explanation"),
  generosityScore: integer("generosity_score"),
  readyForMessaging: boolean("ready_for_messaging").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("evaluated_content_contact_id_idx").on(table.contactId),
  index("evaluated_content_content_id_idx").on(table.contentId),
]);

// Message Drafts table
export const messageDrafts = pgTable("message_drafts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  evaluatedContentId: varchar("evaluated_content_id").notNull().references(() => evaluatedContent.id, { onDelete: "cascade" }),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  emailDraft: text("email_draft"),
  smsDraft: text("sms_draft"),
  subjectLine1: text("subject_line_1"),
  subjectLine2: text("subject_line_2"),
  subjectLine3: text("subject_line_3"),
  status: messageDraftStatusEnum("status").default("draft"),
  adminComments: text("admin_comments"),
  
  // Audit trail fields - preserve original AI-generated content
  originalEmailDraft: text("original_email_draft"),
  originalSmsDraft: text("original_sms_draft"),
  
  // Edit tracking
  editedBy: varchar("edited_by").references(() => users.id),
  editedAt: timestamp("edited_at"),
  
  // Approval/Rejection tracking
  approvedBy: varchar("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  rejectedBy: varchar("rejected_by").references(() => users.id),
  rejectedAt: timestamp("rejected_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("message_drafts_contact_id_idx").on(table.contactId),
  index("message_drafts_status_idx").on(table.status),
]);

// Content Scout Deliveries table - tracks actual email/SMS sends
export const contentDeliveries = pgTable("content_deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageDraftId: varchar("message_draft_id").notNull().references(() => messageDrafts.id, { onDelete: "cascade" }),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  channel: deliveryChannelEnum("channel").notNull(), // 'email' or 'sms'
  status: varchar("status").notNull().default("pending"), // pending, sent, failed, bounced
  scheduledFor: timestamp("scheduled_for"),
  sentAt: timestamp("sent_at"),
  externalId: text("external_id"), // Brevo message ID
  metadata: jsonb("metadata"), // Additional tracking data
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("content_deliveries_draft_id_idx").on(table.messageDraftId),
  index("content_deliveries_contact_id_idx").on(table.contactId),
  index("content_deliveries_status_idx").on(table.status),
]);

// Engagement Logs table
export const engagementLogs = pgTable("engagement_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  deliveryId: varchar("delivery_id").references(() => contentDeliveries.id, { onDelete: "cascade" }),
  eventType: varchar("event_type").notNull(), // sent, opened, clicked, replied, bounced
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("engagement_logs_contact_id_idx").on(table.contactId),
  index("engagement_logs_delivery_id_idx").on(table.deliveryId),
  index("engagement_logs_event_type_idx").on(table.eventType),
]);

// Message Analytics table - Aggregated performance metrics and AI insights
export const messageAnalytics = pgTable("message_analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageDraftId: varchar("message_draft_id").notNull().references(() => messageDrafts.id, { onDelete: "cascade" }),
  deliveryId: varchar("delivery_id").references(() => contentDeliveries.id, { onDelete: "cascade" }),
  contactId: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  
  // Message attributes for analysis
  tone: varchar("tone"),
  subjectLine: text("subject_line"),
  contentType: varchar("content_type"),
  
  // Aggregated metrics
  delivered: boolean("delivered").default(false),
  opened: boolean("opened").default(false),
  clicked: boolean("clicked").default(false),
  replied: boolean("replied").default(false),
  bounced: boolean("bounced").default(false),
  unsubscribed: boolean("unsubscribed").default(false),
  
  // Event counts
  openCount: integer("open_count").default(0),
  clickCount: integer("click_count").default(0),
  
  // Timestamps
  deliveredAt: timestamp("delivered_at"),
  firstOpenedAt: timestamp("first_opened_at"),
  firstClickedAt: timestamp("first_clicked_at"),
  repliedAt: timestamp("replied_at"),
  
  // Calculated rates (stored as percentages 0-100)
  openRate: integer("open_rate").default(0),
  clickRate: integer("click_rate").default(0),
  
  // AI-generated insights and recommendations
  aiRecommendations: jsonb("ai_recommendations").default(sql`'{}'::jsonb`),
  performanceScore: integer("performance_score").default(0),
  analyzed: boolean("analyzed").default(false),
  analyzedAt: timestamp("analyzed_at"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("message_analytics_draft_id_idx").on(table.messageDraftId),
  index("message_analytics_contact_id_idx").on(table.contactId),
  index("message_analytics_performance_idx").on(table.performanceScore),
  index("message_analytics_analyzed_idx").on(table.analyzed),
]);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  contacts: many(contacts),
  reminders: many(reminders),
  interactions: many(interactions),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  user: one(users, {
    fields: [contacts.userId],
    references: [users.id],
  }),
  reminders: many(reminders),
  interactions: many(interactions),
  contentSuggestions: many(contentSuggestions),
  evaluatedContent: many(evaluatedContent),
  messageDrafts: many(messageDrafts),
  engagementLogs: many(engagementLogs),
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

export const contentSuggestionsRelations = relations(contentSuggestions, ({ one, many }) => ({
  contact: one(contacts, {
    fields: [contentSuggestions.contactId],
    references: [contacts.id],
  }),
  evaluations: many(evaluatedContent),
}));

export const evaluatedContentRelations = relations(evaluatedContent, ({ one, many }) => ({
  contact: one(contacts, {
    fields: [evaluatedContent.contactId],
    references: [contacts.id],
  }),
  contentSuggestion: one(contentSuggestions, {
    fields: [evaluatedContent.contentId],
    references: [contentSuggestions.id],
  }),
  messageDrafts: many(messageDrafts),
}));

export const messageDraftsRelations = relations(messageDrafts, ({ one, many }) => ({
  contact: one(contacts, {
    fields: [messageDrafts.contactId],
    references: [contacts.id],
  }),
  evaluatedContent: one(evaluatedContent, {
    fields: [messageDrafts.evaluatedContentId],
    references: [evaluatedContent.id],
  }),
  contentDeliveries: many(contentDeliveries),
}));

export const contentDeliveriesRelations = relations(contentDeliveries, ({ one, many }) => ({
  messageDraft: one(messageDrafts, {
    fields: [contentDeliveries.messageDraftId],
    references: [messageDrafts.id],
  }),
  contact: one(contacts, {
    fields: [contentDeliveries.contactId],
    references: [contacts.id],
  }),
  engagementLogs: many(engagementLogs),
}));

export const engagementLogsRelations = relations(engagementLogs, ({ one }) => ({
  contact: one(contacts, {
    fields: [engagementLogs.contactId],
    references: [contacts.id],
  }),
  delivery: one(contentDeliveries, {
    fields: [engagementLogs.deliveryId],
    references: [contentDeliveries.id],
  }),
}));

export const messageAnalyticsRelations = relations(messageAnalytics, ({ one }) => ({
  messageDraft: one(messageDrafts, {
    fields: [messageAnalytics.messageDraftId],
    references: [messageDrafts.id],
  }),
  delivery: one(contentDeliveries, {
    fields: [messageAnalytics.deliveryId],
    references: [contentDeliveries.id],
  }),
  contact: one(contacts, {
    fields: [messageAnalytics.contactId],
    references: [contacts.id],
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

export const insertContentSuggestionSchema = createInsertSchema(contentSuggestions).omit({
  id: true,
  createdAt: true,
});

export const insertEvaluatedContentSchema = createInsertSchema(evaluatedContent).omit({
  id: true,
  createdAt: true,
});

export const insertMessageDraftSchema = createInsertSchema(messageDrafts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContentDeliverySchema = createInsertSchema(contentDeliveries).omit({
  id: true,
  createdAt: true,
});

export const insertEngagementLogSchema = createInsertSchema(engagementLogs).omit({
  id: true,
  createdAt: true,
});

export const insertMessageAnalyticsSchema = createInsertSchema(messageAnalytics).omit({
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
export type InsertContentSuggestion = z.infer<typeof insertContentSuggestionSchema>;
export type ContentSuggestion = typeof contentSuggestions.$inferSelect;
export type InsertEvaluatedContent = z.infer<typeof insertEvaluatedContentSchema>;
export type EvaluatedContent = typeof evaluatedContent.$inferSelect;
export type InsertMessageDraft = z.infer<typeof insertMessageDraftSchema>;
export type MessageDraft = typeof messageDrafts.$inferSelect;
export type InsertContentDelivery = z.infer<typeof insertContentDeliverySchema>;
export type ContentDelivery = typeof contentDeliveries.$inferSelect;
export type InsertEngagementLog = z.infer<typeof insertEngagementLogSchema>;
export type EngagementLog = typeof engagementLogs.$inferSelect;
export type InsertMessageAnalytics = z.infer<typeof insertMessageAnalyticsSchema>;
export type MessageAnalytics = typeof messageAnalytics.$inferSelect;

// Extended types for API responses
export type ContactWithStats = Contact & {
  lastContactedAt?: Date | null;
  upcomingReminderAt?: Date | null;
};

export type ReminderWithDetails = Reminder & {
  contact: Contact;
  nextOccurrence?: ReminderOccurrence;
};

export type InteractionWithDetails = Interaction & {
  contact: Contact;
  reminder?: Reminder;
};

// Content Scout extended types
export type ContentSuggestionWithEvaluation = ContentSuggestion & {
  evaluation?: EvaluatedContent;
};

export type EvaluatedContentWithDetails = EvaluatedContent & {
  content: ContentSuggestion;
  contact: Contact;
};

export type MessageDraftWithDetails = MessageDraft & {
  contact: Contact;
  evaluatedContent: EvaluatedContentWithDetails;
};

export type EngagementLogWithDetails = EngagementLog & {
  contact: Contact;
  messageDraft: MessageDraft;
};

export type MessageAnalyticsWithDetails = MessageAnalytics & {
  messageDraft: MessageDraftWithDetails;
  contact: Contact;
};
