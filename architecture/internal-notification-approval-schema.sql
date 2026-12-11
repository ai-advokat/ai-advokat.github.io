-- Candidate dedicated notification database ONLY. Not a production legal DB migration.
CREATE TABLE IF NOT EXISTS internal_notification_approvals (
  approval_id TEXT PRIMARY KEY NOT NULL,
  sender_id TEXT NOT NULL,
  template_version TEXT NOT NULL CHECK(template_version = '1.0.0'),
  approved_by TEXT NOT NULL CHECK(length(approved_by) BETWEEN 1 AND 80),
  approved_ms INTEGER NOT NULL,
  expires_ms INTEGER NOT NULL CHECK(expires_ms > approved_ms AND expires_ms <= approved_ms + 900000),
  state TEXT NOT NULL DEFAULT 'approved' CHECK(state IN ('approved','claimed','accepted','uncertain')),
  claimed_ms INTEGER,
  completed_ms INTEGER,
  CHECK((state = 'approved' AND claimed_ms IS NULL) OR (state <> 'approved' AND claimed_ms IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS internal_notification_claim_time ON internal_notification_approvals(claimed_ms);
