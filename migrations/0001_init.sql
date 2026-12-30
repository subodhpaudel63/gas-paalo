CREATE TABLE dealers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, area TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, dealer_id INTEGER NOT NULL REFERENCES dealers(id), expires_at INTEGER NOT NULL
);
CREATE TABLE households (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
  language TEXT NOT NULL DEFAULT 'ne' CHECK (language IN ('ne','en'))
);
CREATE TABLE requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE,
  household_id INTEGER NOT NULL REFERENCES households(id), dealer_id INTEGER NOT NULL REFERENCES dealers(id),
  status TEXT NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING','OFFERED','COLLECTED','EXPIRED','CANCELLED')),
  pickup_code TEXT, offered_at INTEGER, expires_at INTEGER, collected_at INTEGER, created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX one_active ON requests(household_id) WHERE status IN ('WAITING','OFFERED');
CREATE UNIQUE INDEX live_code ON requests(dealer_id, pickup_code) WHERE status = 'OFFERED';
CREATE INDEX queue_order ON requests(dealer_id, status, id);
CREATE TABLE stock_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT, dealer_id INTEGER NOT NULL REFERENCES dealers(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0), submit_token TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL
);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES requests(id),
  kind TEXT NOT NULL, phone TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL,
  sent_at INTEGER, claimed_at INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
  UNIQUE (request_id, kind)
);
