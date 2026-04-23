-- AI Data Assistant - Database Setup & Seed Script
-- Run this against your PostgreSQL database

-- Create tables
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(255),
  email VARCHAR(255) UNIQUE NOT NULL,
  "createdAt" TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  status VARCHAR(20) CHECK (status IN ('pending', 'completed')) DEFAULT 'pending',
  "createdAt" TIMESTAMP DEFAULT NOW()
);

-- Seed users from Saudi Arabia and neighboring regions
INSERT INTO users (name, city, email, "createdAt") VALUES
  ('Ahmed Al-Rashidi', 'Riyadh', 'ahmed.rashidi@example.com', '2025-01-15'),
  ('Fatima Al-Zahra', 'Riyadh', 'fatima.zahra@example.com', '2025-01-20'),
  ('Mohammed Al-Otaibi', 'Jeddah', 'mohammed.otaibi@example.com', '2025-02-05'),
  ('Sara Al-Qahtani', 'Riyadh', 'sara.qahtani@example.com', '2025-02-14'),
  ('Khalid Al-Harbi', 'Dammam', 'khalid.harbi@example.com', '2025-03-01'),
  ('Noura Al-Shehri', 'Jeddah', 'noura.shehri@example.com', '2025-03-10'),
  ('Abdullah Al-Ghamdi', 'Mecca', 'abdullah.ghamdi@example.com', '2025-03-22'),
  ('Hessa Al-Mutairi', 'Riyadh', 'hessa.mutairi@example.com', '2025-04-01'),
  ('Omar Al-Dosari', 'Dammam', 'omar.dosari@example.com', '2025-04-15'),
  ('Reem Al-Saud', 'Riyadh', 'reem.saud@example.com', '2025-05-01'),
  ('Tariq Al-Maliki', 'Medina', 'tariq.maliki@example.com', '2025-05-10'),
  ('Lina Al-Aqeel', 'Jeddah', 'lina.aqeel@example.com', '2025-06-01'),
  ('Bader Al-Enezi', 'Riyadh', 'bader.enezi@example.com', '2025-06-15'),
  ('Mona Al-Zahrani', 'Taif', 'mona.zahrani@example.com', '2025-07-01'),
  ('Faisal Al-Subaie', 'Riyadh', 'faisal.subaie@example.com', '2025-07-20')
ON CONFLICT (email) DO NOTHING;

-- Seed orders
INSERT INTO orders ("userId", amount, status, "createdAt") VALUES
  (1, 1200.00, 'completed', '2025-01-20'),
  (1, 850.50, 'completed', '2025-02-10'),
  (2, 3400.00, 'completed', '2025-02-15'),
  (3, 500.00, 'pending', '2025-02-20'),
  (4, 2100.75, 'completed', '2025-03-01'),
  (5, 750.00, 'completed', '2025-03-15'),
  (6, 980.00, 'pending', '2025-03-25'),
  (7, 4500.00, 'completed', '2025-04-05'),
  (8, 1350.00, 'completed', '2025-04-10'),
  (1, 2200.00, 'completed', '2025-04-20'),
  (9, 670.50, 'pending', '2025-05-01'),
  (10, 5600.00, 'completed', '2025-05-15'),
  (11, 890.25, 'completed', '2025-05-20'),
  (2, 1100.00, 'completed', '2025-06-01'),
  (12, 3200.00, 'pending', '2025-06-10'),
  (13, 4800.00, 'completed', '2025-06-25'),
  (4, 920.00, 'completed', '2025-07-01'),
  (14, 2750.00, 'completed', '2025-07-10'),
  (15, 1680.00, 'completed', '2025-07-15'),
  (3, 3100.00, 'completed', '2025-07-20'),
  (5, 420.00, 'pending', '2025-08-01'),
  (8, 7200.00, 'completed', '2025-08-10'),
  (10, 1950.00, 'completed', '2025-08-15'),
  (1, 3300.00, 'completed', '2025-09-01'),
  (6, 880.75, 'pending', '2025-09-10')
ON CONFLICT DO NOTHING;

-- Verify
SELECT 
  'users' as table_name, COUNT(*) as rows FROM users
UNION ALL
SELECT 
  'orders' as table_name, COUNT(*) as rows FROM orders;
