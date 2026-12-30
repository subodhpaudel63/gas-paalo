-- Fake suppliers for LOCAL map testing only. They cannot log in.
INSERT OR IGNORE INTO dealers (name, area, phone, password_hash, approved, created_at, lat, lng) VALUES
('Demo Lakeside Gas','Lakeside','9800000001','x',1,0,28.2101,83.9601),
('Demo Mahendrapul Gas','Mahendrapul','9800000002','x',1,0,28.2229,83.9872),
('Demo Chipledhunga Gas','Chipledhunga','9800000003','x',1,0,28.2180,83.9855),
('Demo Bagar Gas','Bagar','9800000004','x',1,0,28.2385,83.9903),
('Demo Birauta Gas','Birauta','9800000005','x',1,0,28.1923,83.9716);
