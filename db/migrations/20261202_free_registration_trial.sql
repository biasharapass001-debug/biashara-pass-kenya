-- Biashara Pass free registration campaign
-- New direct and agent business registrations receive a trial subscription
-- expiring at 23:59:59 Africa/Nairobi on 10 December 2026.
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS is_trial boolean NOT NULL DEFAULT false;
