-- Migration: Add audit trail fields to message_drafts table
-- Date: 2025-11-02
-- Phase: 5 - Approval Queue Enhancement

-- Add audit trail columns to message_drafts
ALTER TABLE message_drafts 
  ADD COLUMN IF NOT EXISTS original_email_draft TEXT,
  ADD COLUMN IF NOT EXISTS original_sms_draft TEXT,
  ADD COLUMN IF NOT EXISTS edited_by VARCHAR REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS approved_by VARCHAR REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS rejected_by VARCHAR REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP;

-- Backfill original drafts from existing data (one-time migration)
UPDATE message_drafts 
SET 
  original_email_draft = email_draft,
  original_sms_draft = sms_draft
WHERE original_email_draft IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN message_drafts.original_email_draft IS 'Preserves the original AI-generated email draft before any edits';
COMMENT ON COLUMN message_drafts.original_sms_draft IS 'Preserves the original AI-generated SMS draft before any edits';
COMMENT ON COLUMN message_drafts.edited_by IS 'User ID who last edited this draft';
COMMENT ON COLUMN message_drafts.edited_at IS 'Timestamp of last edit';
COMMENT ON COLUMN message_drafts.approved_by IS 'User ID who approved this draft';
COMMENT ON COLUMN message_drafts.approved_at IS 'Timestamp of approval';
COMMENT ON COLUMN message_drafts.rejected_by IS 'User ID who rejected this draft';
COMMENT ON COLUMN message_drafts.rejected_at IS 'Timestamp of rejection';
