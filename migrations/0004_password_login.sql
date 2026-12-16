-- In-app email + password login (no external identity provider needed).
ALTER TABLE users ADD COLUMN password_hash TEXT;       -- PBKDF2-SHA256, base64
ALTER TABLE users ADD COLUMN password_salt TEXT;       -- random 16 bytes, base64
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN failed_logins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until TEXT;

-- Only a SHA-256 of the session token is stored, so a database leak does not expose live sessions.
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL REFERENCES users(email),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_auth_sessions_email ON auth_sessions(email);
