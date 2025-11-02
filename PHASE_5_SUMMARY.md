# Content Scout - Phase 5 Summary: Approval Queue & Audit Trail

**Completion Date:** November 2, 2025  
**Status:** ✅ Complete

## Phase 5 Overview

Phase 5 implemented a comprehensive approval queue system with audit trail tracking, inline editing capabilities, and Make.com webhook integration for Content Scout's message draft approval workflow.

---

## 🎯 Phase 5 Objectives

1. ✅ Implement audit trail tracking for all message draft modifications
2. ✅ Enable inline editing of message drafts before approval
3. ✅ Add webhook triggers for Make.com automation integration
4. ✅ Build comprehensive UI for draft management and approval workflow
5. ✅ Track who approved/rejected/edited drafts and when

---

## 🏗️ Implementation Details

### 1. Database Schema Updates

**New Fields Added to `message_drafts` Table:**
```sql
editedBy          VARCHAR(255)      -- User ID who last edited the draft
editedAt          TIMESTAMP         -- Timestamp of last edit
approvedBy        VARCHAR(255)      -- User ID who approved the draft
approvedAt        TIMESTAMP         -- Timestamp of approval
rejectedBy        VARCHAR(255)      -- User ID who rejected the draft
rejectedAt        TIMESTAMP         -- Timestamp of rejection
originalEmailDraft TEXT             -- Original AI-generated email before edits
```

**Migration File:** `db/migrations/005_add_audit_trail_to_message_drafts.sql`

**Purpose:** Complete audit trail for compliance, accountability, and workflow analytics.

---

### 2. Storage Layer Enhancements

**New Methods Added to `server/storage.ts`:**

#### `editMessageDraft(id, updates, userId)`
- Updates draft content (email, SMS, subject lines)
- Records `editedBy` and `editedAt` audit fields
- Returns updated draft

#### `updateMessageDraftStatus(id, status, userId, adminComments)`
- Updates draft status (draft → approved/rejected)
- Records approval/rejection audit fields based on status
- Supports optional admin comments for rejections

**Key Features:**
- Automatic audit trail tracking
- Type-safe updates using Drizzle ORM
- Timestamp tracking for all modifications

---

### 3. API Endpoints

#### `PATCH /api/message-drafts/:id`
**Purpose:** Edit message draft content before approval

**Request Body:**
```json
{
  "emailDraft": "Updated email content",
  "smsDraft": "Updated SMS content",
  "subjectLine1": "Updated subject 1",
  "subjectLine2": "Updated subject 2",
  "subjectLine3": "Updated subject 3"
}
```

**Response:** Updated MessageDraft object with audit fields populated

**Webhook:** Triggers `message_edited` webhook on success

---

#### `PATCH /api/message-drafts/:id/status`
**Purpose:** Approve or reject message drafts

**Request Body:**
```json
{
  "status": "approved|rejected",
  "adminComments": "Optional rejection reason"
}
```

**Response:** Updated MessageDraft object with approval/rejection audit fields

**Webhooks:**
- Triggers `message_approved` webhook when status = "approved"
- Triggers `message_rejected` webhook when status = "rejected"

---

### 4. Make.com Webhook Integration

**Webhook Helper Function:** `triggerWebhook(event, data)`

**Supported Events:**
1. `message_approved` - Fires when draft is approved
2. `message_edited` - Fires when draft content is edited
3. `message_rejected` - Fires when draft is rejected

**Configuration (Environment Variables):**
```env
MAKE_WEBHOOK_APPROVE=https://hook.us2.make.com/...
MAKE_WEBHOOK_EDIT=https://hook.us2.make.com/...
MAKE_WEBHOOK_REJECT=https://hook.us2.make.com/...
```

**Webhook Payload Structure:**
```json
{
  "event": "message_approved|message_edited|message_rejected",
  "timestamp": "2025-11-02T21:30:00.000Z",
  "draftId": "draft_id_here",
  "contactId": "contact_id_here",
  "approvedBy": "user_id_here",
  "approvedAt": "2025-11-02T21:30:00.000Z"
}
```

**Error Handling:**
- Gracefully logs webhook failures without breaking main flow
- Non-blocking - draft operations succeed even if webhook fails
- Detailed logging for debugging webhook issues

---

### 5. Message Generation Service Updates

**File:** `server/services/message-generation.ts`

**Enhancement:** Save original AI-generated email to `originalEmailDraft` field

**Purpose:** 
- Track which drafts have been edited vs. original AI output
- Enable A/B testing of edited vs. AI-generated messages
- Audit trail for comparing AI performance with human edits

**Implementation:**
```typescript
originalEmailDraft: emailDraft  // Save original before any edits
```

---

### 6. Enhanced UI Features

**File:** `client/src/pages/message-drafts.tsx`

#### Inline Editing Functionality
- **Edit Mode Toggle:** Click "Edit Draft" to enter edit mode
- **Editable Fields:**
  - All 3 subject line options
  - Email draft (200px textarea with monospace font)
  - SMS draft (100px textarea)
- **Save/Cancel Actions:**
  - Save Changes button persists edits
  - Cancel button discards changes
  - Loading states during save operations

#### Audit Trail Display
**Visual Indicator:** Blue-bordered info box showing:
- ✏️ Edit history (who edited, when)
- ✅ Approval history (who approved, when)
- ❌ Rejection history (who rejected, when)

**Example:**
```
Audit Trail:
✏️ Edited by user 47071867... on 11/2/2025, 9:30:00 PM
✅ Approved by user 47071867... on 11/2/2025, 9:45:00 PM
```

#### Status Filter Tabs
- **Pending (draft):** Drafts awaiting approval
- **Approved:** Approved drafts ready for sending
- **Rejected:** Rejected drafts with admin comments

#### Action Buttons
**For Draft Status:**
1. Edit Draft - Enter inline edit mode
2. Approve - Mark as approved (triggers webhook)
3. Reject - Show comment textarea, confirm rejection (triggers webhook)

**In Edit Mode:**
1. Save Changes - Persist edits (triggers webhook)
2. Cancel - Discard edits and exit edit mode

---

## 🔍 Testing Guide

### Test Scenario 1: Edit a Draft
1. Navigate to Message Drafts page
2. Filter by "Pending" status
3. Click "Edit Draft" on any draft
4. Modify email content, SMS, or subject lines
5. Click "Save Changes"
6. **Expected Results:**
   - Draft updates with new content
   - Audit trail shows edit timestamp
   - Success toast notification appears
   - Make.com webhook fires (`message_edited`)

### Test Scenario 2: Approve a Draft
1. Navigate to Message Drafts page
2. Click "Approve" on a draft
3. **Expected Results:**
   - Status changes to "approved"
   - Audit trail shows approval timestamp
   - Draft moves to "Approved" filter tab
   - Make.com webhook fires (`message_approved`)

### Test Scenario 3: Reject a Draft
1. Navigate to Message Drafts page
2. Click "Reject" on a draft
3. Enter optional rejection reason
4. Click "Confirm Reject"
5. **Expected Results:**
   - Status changes to "rejected"
   - Admin comments stored and displayed
   - Audit trail shows rejection timestamp
   - Draft moves to "Rejected" filter tab
   - Make.com webhook fires (`message_rejected`)

### Test Scenario 4: View Audit Trail
1. Edit a draft and save
2. View the draft card
3. **Expected Results:**
   - Blue audit trail box appears
   - Shows edit timestamp and user ID
   - Displays in chronological order

---

## 📊 Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     APPROVAL QUEUE WORKFLOW                     │
└─────────────────────────────────────────────────────────────────┘

1. AI generates message draft
   └─> originalEmailDraft saved
   └─> Status: draft

2. User reviews draft
   ├─> OPTION A: Edit Draft
   │   ├─> PATCH /api/message-drafts/:id
   │   ├─> editedBy & editedAt recorded
   │   └─> Webhook: message_edited
   │
   ├─> OPTION B: Approve
   │   ├─> PATCH /api/message-drafts/:id/status
   │   ├─> Status: approved
   │   ├─> approvedBy & approvedAt recorded
   │   └─> Webhook: message_approved
   │
   └─> OPTION C: Reject
       ├─> PATCH /api/message-drafts/:id/status
       ├─> Status: rejected
       ├─> rejectedBy & rejectedAt recorded
       ├─> adminComments saved
       └─> Webhook: message_rejected

3. Make.com receives webhook
   └─> Triggers automation workflows
       ├─> Send approved drafts via Brevo (email + SMS)
       ├─> Log rejections to analytics
       └─> Send notifications to team
```

---

## 🔐 Security & Compliance

### Audit Trail Benefits
- **Compliance:** Track who approved outreach messages for SOC2/GDPR
- **Accountability:** Know who edited what and when
- **Analytics:** Measure edit rates, approval times, rejection reasons
- **Quality Control:** Compare AI-generated vs. edited message performance

### Data Integrity
- User IDs stored (not emails) for privacy
- Timestamps in UTC for consistency
- Immutable audit fields (no updates allowed)
- Original drafts preserved for comparison

---

## 📁 Files Modified/Created

### Created Files
- `db/migrations/005_add_audit_trail_to_message_drafts.sql`
- `PHASE_5_SUMMARY.md` (this file)

### Modified Files
- `shared/schema.ts` - Added audit trail fields to messageDrafts table
- `server/storage.ts` - Added editMessageDraft method, updated updateMessageDraftStatus
- `server/routes.ts` - Added edit endpoint, webhook helper, updated status endpoint
- `server/services/message-generation.ts` - Save originalEmailDraft field
- `client/src/pages/message-drafts.tsx` - Added inline editing UI and audit trail display

---

## 🎯 Phase 5 Success Metrics

### Functionality Delivered
✅ Audit trail tracking (6 new fields)  
✅ Inline editing with Save/Cancel  
✅ Webhook integration (3 events)  
✅ UI enhancements (edit mode, audit display)  
✅ Original draft preservation  
✅ Rejection comment workflow  
✅ Status-based filtering  

### Code Quality
✅ TypeScript type safety maintained  
✅ Database migration executed cleanly  
✅ No LSP errors  
✅ Follows existing code conventions  
✅ Test IDs added for all interactive elements  

### Production Readiness
✅ Error handling for webhook failures  
✅ Loading states for async operations  
✅ Validation on API endpoints  
✅ Graceful degradation if webhooks not configured  
✅ User-friendly toast notifications  

---

## 🚀 Next Steps: Phase 6 - CRM Integration (Brevo)

Phase 6 will integrate Brevo for both email and SMS delivery of approved message drafts to prospects.

**Planned Features:**
1. Brevo email delivery for approved drafts via Transactional Email API
2. Brevo SMS delivery for approved drafts via Transactional SMS API
3. Delivery tracking and status monitoring
4. Engagement tracking (opens, clicks, replies)
5. Retry logic for failed deliveries
6. Unsubscribe/opt-out handling

**Brevo API Endpoints:**
- Email: `POST https://api.brevo.com/v3/smtp/email`
- SMS: `POST https://api.brevo.com/v3/transactionalSMS/sms`

**Prerequisites:**
- `BREVO_API_KEY` - Brevo API key for authentication
- `BREVO_SENDER_NAME` - Sender name (e.g., "ClarityOps")
- `BREVO_SMS_SENDER` - Verified SMS sender number (e.g., "+1XXXXXXXXXX")
- Make.com webhook URLs configured (Phase 5 integration - already complete)

**Integration Flow:**
1. When `message_approved` webhook fires, Make.com (or native backend service) will:
   - Detect message type (email or SMS based on draft content)
   - Route to appropriate Brevo API endpoint
   - Track delivery status in `deliveries` table
   - Log engagement events in `engagement_logs` table

**Note:** All webhook logic from Phase 5 remains unchanged. The only difference is what happens after Make.com receives the webhook - it will now route to Brevo exclusively for both email and SMS delivery.

---

## 📝 Technical Notes

### Database Migration Best Practices
- Migration uses `ALTER TABLE` with `ADD COLUMN IF NOT EXISTS`
- Safe to run multiple times (idempotent)
- No data loss or destructive operations
- Preserves existing drafts

### API Design Decisions
- Separate endpoints for edit vs. status change (single responsibility)
- userId extracted from authenticated session (not request body)
- Webhooks fire asynchronously (non-blocking)
- Partial updates supported in edit endpoint

### UI/UX Improvements
- Edit mode isolated per draft (not global)
- Cancel button restores original values
- Visual feedback during saves (loading states)
- Audit trail only shown when data exists
- Clear distinction between edit/approve/reject actions

---

## ✅ Phase 5 Complete

Phase 5 successfully implemented a production-ready approval queue system with comprehensive audit trails, inline editing, and Make.com webhook integration. The system is now ready for Phase 6 (CRM Integration) to begin sending approved drafts to prospects via Brevo for both email and SMS delivery.

**Total Implementation Time:** 1 session  
**Files Created:** 2  
**Files Modified:** 5  
**New Database Fields:** 6  
**New API Endpoints:** 1 (+ 1 modified)  
**Webhook Events:** 3

---

## 📋 Amendment: Phase 5 → Phase 6 Transition Clarification

**Important Updates Before Starting Phase 6:**

1. ✅ **Brevo Exclusive Integration** - Use Brevo for both email AND SMS delivery (no Twilio)
2. ✅ **Webhook Logic Unchanged** - All three webhook events (`message_approved`, `message_edited`, `message_rejected`) remain identical from Phase 5
3. ✅ **Brevo Dual-Channel Support** - Brevo Transactional API handles both email and SMS through separate endpoints
4. ✅ **Environment Variables Required:**
   - `BREVO_API_KEY` - API authentication
   - `BREVO_SENDER_NAME` - Sender display name (e.g., "ClarityOps")
   - `BREVO_SMS_SENDER` - Verified phone number for SMS (e.g., "+1XXXXXXXXXX")
5. ✅ **Replit-Native Architecture** - Continue using Replit's built-in PostgreSQL database (no Supabase or external DB dependencies)

**Phase 6 Delivery Mechanism:**
- Make.com (or native backend service) receives webhook → detects message type → routes to appropriate Brevo API:
  - Email drafts → `POST https://api.brevo.com/v3/smtp/email`
  - SMS drafts → `POST https://api.brevo.com/v3/transactionalSMS/sms`

**System Remains Fully Self-Contained:**
- All data in Replit PostgreSQL
- All processing in Replit workflows
- Brevo used only for final delivery (not storage)
- Make.com webhooks optional (can implement native delivery in backend)
