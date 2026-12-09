ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS profile_last_active_at timestamptz;
