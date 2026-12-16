-- Sign-in names for admin-created accounts. Existing rows keep signing in with email.
ALTER TABLE users ADD COLUMN username TEXT;
CREATE UNIQUE INDEX idx_users_username ON users(username);
