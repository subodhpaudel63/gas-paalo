-- Makes the per-number limits checked at join time quick.
CREATE INDEX IF NOT EXISTS requests_household ON requests(household_id, status, collected_at);
