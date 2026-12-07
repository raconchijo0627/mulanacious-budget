CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  username text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (lower(username));

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT '',
  is_main boolean NOT NULL DEFAULT false,
  default_role text NOT NULL DEFAULT 'Member' CHECK (default_role IN ('Member', 'Viewer')),
  pin_hash text NOT NULL,
  pin_failed_attempts smallint NOT NULL DEFAULT 0 CHECK (pin_failed_attempts BETWEEN 0 AND 5),
  pin_locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_one_main_per_user
  ON profiles(user_id) WHERE is_main;
CREATE INDEX IF NOT EXISTS profiles_user_idx ON profiles(user_id);

CREATE TABLE IF NOT EXISTS households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  currency text NOT NULL DEFAULT 'PHP' CHECK (currency ~ '^[A-Z]{3}$'),
  timezone text NOT NULL DEFAULT 'Asia/Manila',
  month_start smallint NOT NULL DEFAULT 1 CHECK (month_start BETWEEN 1 AND 28),
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
  family_mode boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('Owner', 'Member', 'Viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id)
);
CREATE INDEX IF NOT EXISTS memberships_user_idx ON memberships(user_id, household_id);

CREATE TABLE IF NOT EXISTS household_profiles (
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('Member', 'Viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, profile_id)
);

CREATE TABLE IF NOT EXISTS invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('Member', 'Viewer')),
  token_hash text NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES users(id),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invites_household_idx ON invites(household_id, created_at DESC);
CREATE INDEX IF NOT EXISTS invites_email_idx ON invites(email);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  household_id uuid REFERENCES households(id) ON DELETE SET NULL,
  profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS trusted_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trusted_devices_user_idx ON trusted_devices(user_id);

CREATE TABLE IF NOT EXISTS challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('signup', 'login', 'reset_password', 'profile_pin_reset')),
  code_hash text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  send_count smallint NOT NULL DEFAULT 1 CHECK (send_count BETWEEN 1 AND 5),
  last_sent_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS challenges_email_purpose_idx ON challenges(email, purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS challenges_expiry_idx ON challenges(expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key text PRIMARY KEY,
  count integer NOT NULL CHECK (count >= 0),
  window_started_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits(window_started_at);

CREATE TABLE IF NOT EXISTS budget_members (
  id text NOT NULL CHECK (length(id) BETWEEN 1 AND 100),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  color text NOT NULL,
  avatar text NOT NULL DEFAULT '',
  is_primary boolean NOT NULL DEFAULT false,
  role text NOT NULL DEFAULT 'Member',
  visibility text NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  created_by_profile_id uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);
CREATE INDEX IF NOT EXISTS budget_members_household_idx ON budget_members(household_id);
CREATE UNIQUE INDEX IF NOT EXISTS budget_members_profile_unique
  ON budget_members(household_id, profile_id) WHERE profile_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS categories (
  id text NOT NULL CHECK (length(id) BETWEEN 1 AND 100),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  icon text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '',
  budget numeric(14, 2),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  visibility text NOT NULL DEFAULT 'shared' CHECK (visibility IN ('shared', 'private')),
  created_by_profile_id uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id),
  CHECK (budget IS NULL OR budget >= 0)
);
CREATE INDEX IF NOT EXISTS categories_household_idx ON categories(household_id, sort_order);

CREATE TABLE IF NOT EXISTS transactions (
  id text NOT NULL CHECK (length(id) BETWEEN 1 AND 100),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  member_id text,
  category_id text,
  amount numeric(14, 2) NOT NULL CHECK (amount <> 0),
  transaction_date date NOT NULL,
  source text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  repeat_monthly boolean NOT NULL DEFAULT false,
  visibility text NOT NULL CHECK (visibility IN ('shared', 'private')),
  created_by_profile_id uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id),
  FOREIGN KEY (household_id, member_id) REFERENCES budget_members(household_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (household_id, category_id) REFERENCES categories(household_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS transactions_household_date_idx ON transactions(household_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS transactions_visibility_idx ON transactions(household_id, visibility, created_by_profile_id);

CREATE TABLE IF NOT EXISTS goals (
  id text NOT NULL CHECK (length(id) BETWEEN 1 AND 100),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name text NOT NULL,
  target numeric(14, 2) NOT NULL CHECK (target > 0),
  current numeric(14, 2) NOT NULL DEFAULT 0 CHECK (current >= 0),
  deadline date,
  member_id text,
  visibility text NOT NULL CHECK (visibility IN ('shared', 'private')),
  created_by_profile_id uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id),
  FOREIGN KEY (household_id, member_id) REFERENCES budget_members(household_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS goals_household_idx ON goals(household_id, visibility, created_by_profile_id);

CREATE TABLE IF NOT EXISTS budgets (
  id text NOT NULL CHECK (length(id) BETWEEN 1 AND 100),
  household_id uuid NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  category_id text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  visibility text NOT NULL CHECK (visibility IN ('shared', 'private')),
  member_id text,
  created_by_profile_id uuid NOT NULL REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id),
  FOREIGN KEY (household_id, category_id) REFERENCES categories(household_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (household_id, member_id) REFERENCES budget_members(household_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS budgets_household_idx ON budgets(household_id, visibility, created_by_profile_id);
