-- DEVELOPMENT DATA EXPORT FOR PRODUCTION MIGRATION
-- Generated: 2025-09-11
-- Target: Production database with existing users

-- =====================================================
-- CONTACTS DATA (3 records)
-- =====================================================
INSERT INTO contacts (id, user_id, full_name, email, phone, relationship_nature, importance_reason, likes, created_at, updated_at) VALUES
('18af929d-1986-4608-9325-1aa032f05d27', '47071867', 'Anthony Delph', 'garrettdelph@gmail.com', '7604569996', 'Prospect', 'Dear friend and business associate ', 'Jesus, family, business ', '2025-08-30 04:53:14.975158', '2025-08-30 04:53:14.975158'),
('a47f1c12-c7c5-4f6b-8d62-6ccf76edfbe2', '47071867', 'Jay ', 'jay@jloop.com', NULL, 'Friend and business owner', 'I am pursuing work with him and have sent him several proposals.', 'Theatre; business; boating (he owns a boat); acting; singing', '2025-09-04 14:03:09.947629', '2025-09-04 14:03:09.947629'),
('8117c9f4-9655-4077-8380-9bfa61745fb0', '47071867', 'Chris Guimond', 'christopher.guimond@modern-mill.com', '619-236-1169', 'Modern Mill', 'Consulting work', NULL, '2025-09-09 00:56:45.042822', '2025-09-09 01:34:54.859');

-- =====================================================
-- REMINDERS DATA (5 records)
-- =====================================================
INSERT INTO reminders (id, user_id, contact_id, schedule_type, specific_at, cadence_every_value, cadence_every_unit, cadence_total_repeats, reason_override, notify_email, notify_sms, status, created_at, updated_at) VALUES
('84c98df6-176d-472a-a339-5300c05cbf3b', '47071867', '18af929d-1986-4608-9325-1aa032f05d27', 'specific', '2025-08-30 10:35:00', NULL, NULL, NULL, 'This is a test', TRUE, TRUE, 'archived', '2025-08-30 10:32:44.211242', '2025-09-01 20:11:05.24'),
('06c0edbe-ac8a-46bb-a022-34c398cf73e4', '47071867', 'a47f1c12-c7c5-4f6b-8d62-6ccf76edfbe2', 'specific', '2025-09-11 16:00:00', NULL, NULL, NULL, 'Prospect follow up • Gentle nudge • Following up on the pricing he asked me to send. The day I sent him the pricing he responded with "I''ve got Covid".
That was Friday, August 29th.', TRUE, FALSE, 'archived', '2025-09-04 14:05:12.889581', '2025-09-11 15:55:54.952'),
('e174415c-7f23-4816-abac-6fe5b5e29ee3', '47071867', '8117c9f4-9655-4077-8380-9bfa61745fb0', 'specific', '2026-09-09 14:00:00', NULL, NULL, NULL, 'Gentle nudge • Tell him my ideas for moving the needle for his goals.
Offer him a 100% guarantee.
Show him MAPS.', TRUE, FALSE, 'active', '2025-09-09 00:57:49.037117', '2025-09-09 01:34:46.565'),
('6c152c69-eba7-49e6-bcd5-40b9e4702a52', '47071867', '8117c9f4-9655-4077-8380-9bfa61745fb0', 'specific', '2025-09-11 16:00:00', NULL, NULL, NULL, 'Prospect follow up • this is a test.', TRUE, TRUE, 'archived', '2025-09-11 15:54:04.65666', '2025-09-11 15:56:20.05'),
('2d3bba71-92df-4291-977e-1b3ffa67b56f', '47071867', 'a47f1c12-c7c5-4f6b-8d62-6ccf76edfbe2', 'specific', '2025-09-11 18:10:00', NULL, NULL, NULL, 'Prospect follow up • Call him today.', TRUE, TRUE, 'archived', '2025-09-11 18:08:47.122094', '2025-09-11 18:09:58.96');

-- =====================================================
-- REMINDER OCCURRENCES DATA (6 records)
-- =====================================================
INSERT INTO reminder_occurrences (id, reminder_id, due_at, state, last_error, created_at, updated_at) VALUES
('d67b03fd-d7f4-401f-a9e7-b7e2cd464c34', '84c98df6-176d-472a-a339-5300c05cbf3b', '2025-08-30 10:35:00', 'sent', NULL, '2025-08-30 10:32:44.262091', '2025-09-01 12:50:10.933'),
('test-debug-123', '84c98df6-176d-472a-a339-5300c05cbf3b', '2025-09-01 12:44:09.332371', 'sent', NULL, '2025-09-01 12:43:09.332371', '2025-09-01 12:50:25.477'),
('d049c4cb-13b4-416e-bbd0-658b0752a098', '06c0edbe-ac8a-46bb-a022-34c398cf73e4', '2025-09-11 16:00:00', 'sent', NULL, '2025-09-04 14:05:12.932217', '2025-09-11 15:55:54.819'),
('e1152e99-9e81-43be-91eb-54d0a0f14321', 'e174415c-7f23-4816-abac-6fe5b5e29ee3', '2026-09-09 14:00:00', 'pending', NULL, '2025-09-09 00:57:49.083412', '2025-09-09 00:57:49.083412'),
('f84e9aab-ba65-400e-8f08-08a061c9e138', '6c152c69-eba7-49e6-bcd5-40b9e4702a52', '2025-09-11 16:00:00', 'sent', NULL, '2025-09-11 15:54:04.707815', '2025-09-11 15:56:19.934'),
('e0619a93-a9d6-4790-98ed-1e7ed3d7195c', '2d3bba71-92df-4291-977e-1b3ffa67b56f', '2025-09-11 18:10:00', 'sent', NULL, '2025-09-11 18:08:47.169669', '2025-09-11 18:09:58.845');

-- =====================================================
-- MIGRATION SUMMARY
-- =====================================================
-- Mapped all user_id references from development to production user ID: 47071867
-- Preserved all UUIDs and relationships
-- 3 contacts → 5 reminders → 6 reminder occurrences
-- Status: Ready for production import