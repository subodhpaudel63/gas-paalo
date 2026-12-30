CREATE TABLE login_attempts (phone TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL);
ALTER TABLE messages ADD COLUMN last_error TEXT;
