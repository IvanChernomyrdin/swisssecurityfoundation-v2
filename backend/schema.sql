CREATE TABLE IF NOT EXISTS ard_market_snapshots (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source text NOT NULL CHECK (source IN ('crypto','fiat')),
    fetched_at timestamptz NOT NULL DEFAULT now(),
    quotes jsonb NOT NULL CHECK (jsonb_typeof(quotes) = 'array' AND jsonb_array_length(quotes) > 0)
);
CREATE INDEX IF NOT EXISTS ard_market_latest ON ard_market_snapshots(source, fetched_at DESC);

-- Portal accounts are provisioned only from PostgreSQL.
CREATE TABLE IF NOT EXISTS ard_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9][a-z0-9_.-]{2,47}$'),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 50),
  email text CHECK (char_length(email) BETWEEN 3 AND 254),
  is_active boolean NOT NULL DEFAULT true,
  password_hash bytea,
  salt bytea,
  iterations integer NOT NULL DEFAULT 600000 CHECK(iterations BETWEEN 600000 AND 2000000),
  invite_hash bytea,
  invite_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz,
  CHECK ((password_hash IS NULL) = (salt IS NULL)),
  CHECK (password_hash IS NULL OR (octet_length(password_hash)=32 AND octet_length(salt)=16)),
  CHECK ((invite_hash IS NULL) = (invite_until IS NULL))
);
CREATE TABLE IF NOT EXISTS ard_sessions (
  token_hash bytea PRIMARY KEY CHECK(octet_length(token_hash)=32),
  user_id uuid NOT NULL REFERENCES ard_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS ard_sessions_owner ON ard_sessions(user_id);
CREATE INDEX IF NOT EXISTS ard_sessions_expiry ON ard_sessions(expires_at);

CREATE OR REPLACE FUNCTION ard_revoke_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM ard_sessions WHERE user_id = NEW.id;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER ard_invalidate AFTER UPDATE OF is_active,password_hash,invite_hash,username
ON ard_users FOR EACH ROW EXECUTE FUNCTION ard_revoke_sessions();

CREATE OR REPLACE FUNCTION ard_create_user(login text, full_name text DEFAULT NULL, email_address text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  code text := gen_random_uuid()::text;
BEGIN
  INSERT INTO ard_users(username,display_name,email,invite_hash,invite_until)
  VALUES(lower(trim(login)),coalesce(nullif(trim(full_name),''),trim(login)),nullif(trim(email_address),''),
    sha256(convert_to(code,'UTF8')),clock_timestamp()+interval '24 hours');
  RETURN code;
END $$;

-- Reissue invalidates the previous password, invite and all sessions immediately.
CREATE OR REPLACE FUNCTION ard_reset_access(login text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  code text := gen_random_uuid()::text;
BEGIN
  UPDATE ard_users SET password_hash=NULL,salt=NULL,
    invite_hash=sha256(convert_to(code,'UTF8')),invite_until=clock_timestamp()+interval '24 hours'
  WHERE username=lower(trim(login)) AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'No active account'; END IF;
  RETURN code;
END $$;
REVOKE ALL ON FUNCTION ard_create_user(text,text,text),ard_reset_access(text) FROM PUBLIC;


-- An isolated practice ledger. No routing details or live payment rails.
CREATE TABLE IF NOT EXISTS ard_demo_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES ard_users(id) ON DELETE CASCADE,
 kind text NOT NULL CONSTRAINT ard_demo_kind_v8 CHECK (kind IN ('deposit','withdraw','swap','p2p','c2b','buy','sell')),
 asset text NOT NULL CHECK (asset ~ '^[A-Z0-9_]{1,16}$'),
 amount numeric(28,8) NOT NULL CHECK (amount>0 AND amount<=100000000),
 fee numeric(28,8) NOT NULL CHECK (fee>=0 AND fee<amount),
 target text CHECK (target<>asset AND target ~ '^[A-Z0-9_]{1,16}$'),
 received numeric(28,8) CHECK (received>0 AND received<=100000000),
 source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL DEFAULT clock_timestamp()+interval '60 seconds',
 submitted_at timestamptz,
 settles_at timestamptz,
 cancelled_at timestamptz,
 archived_at timestamptz,
 CHECK ((target IS NULL)=(kind IN ('deposit','withdraw')) AND (target IS NULL)=(received IS NULL)),
 CHECK ((submitted_at IS NULL)=(settles_at IS NULL))
);
-- Upgrade the v7 whitelist without reclassifying historical swaps.
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ard_demo_orders'::regclass AND conname='ard_demo_kind_v8') THEN
  ALTER TABLE ard_demo_orders DROP CONSTRAINT IF EXISTS ard_demo_orders_kind_check,
    ADD CONSTRAINT ard_demo_kind_v8 CHECK (kind IN ('deposit','withdraw','swap','p2p','c2b','buy','sell'));
 END IF;
END $$;
CREATE INDEX IF NOT EXISTS ard_demo_owner ON ard_demo_orders(user_id,submitted_at DESC) WHERE archived_at IS NULL;

-- The database clock is authoritative. Settlement also works while Go is offline.
CREATE OR REPLACE VIEW ard_demo_activity AS
SELECT o.*, CASE WHEN cancelled_at IS NOT NULL THEN 'cancelled'
 WHEN settles_at<=statement_timestamp() THEN 'completed' ELSE 'pending' END AS status
FROM ard_demo_orders o WHERE archived_at IS NULL AND submitted_at IS NOT NULL;

CREATE OR REPLACE VIEW ard_demo_balances AS
SELECT user_id, symbol, sum(delta) AS total, sum(held) AS reserved, sum(delta-held) AS available
FROM ard_demo_activity o
CROSS JOIN LATERAL (VALUES
 (o.asset, CASE WHEN status<>'completed' THEN 0 WHEN kind='deposit' THEN amount ELSE -amount END,
           CASE WHEN status='pending' AND kind<>'deposit' THEN amount ELSE 0 END),
 (o.target, CASE WHEN status='completed' THEN received ELSE 0 END,0)
) moves(symbol,delta,held)
WHERE symbol IS NOT NULL AND status<>'cancelled' GROUP BY user_id,symbol;