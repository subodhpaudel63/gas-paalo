ALTER TABLE dealers ADD COLUMN blocked TEXT CHECK (blocked IN ('REJECTED','SUSPENDED'));
CREATE TABLE complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES requests(id), body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','REVIEWING','RESOLVED')), created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX one_open_complaint ON complaints(request_id) WHERE status <> 'RESOLVED';
CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, dealer_id INTEGER NOT NULL, action TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TRIGGER audit_stock AFTER INSERT ON stock_entries BEGIN
  INSERT INTO audit (dealer_id, action, created_at) VALUES (NEW.dealer_id, 'Stock added: ' || NEW.quantity, NEW.created_at);
END;
CREATE TRIGGER audit_pickup AFTER UPDATE OF status ON requests WHEN NEW.status = 'COLLECTED' BEGIN
  INSERT INTO audit (dealer_id, action, created_at) VALUES (NEW.dealer_id, 'Pickup verified: request ' || NEW.id, NEW.collected_at);
END;
CREATE TRIGGER audit_dealer AFTER UPDATE OF approved, blocked ON dealers BEGIN
  INSERT INTO audit (dealer_id, action, created_at) VALUES (NEW.id,
    CASE WHEN NEW.approved = 1 THEN 'Approved' ELSE COALESCE(NEW.blocked, 'PENDING') END, unixepoch() * 1000);
END;
