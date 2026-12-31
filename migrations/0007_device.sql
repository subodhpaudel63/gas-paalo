ALTER TABLE requests ADD COLUMN device TEXT;
CREATE INDEX idx_requests_device ON requests (device);
