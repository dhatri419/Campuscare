-- Schema for CampusCare PostgreSQL Database (Neon / Vercel)

-- 1. Users Table (Student / Faculty / Staff authentication with full personal details)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  reg_num VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  phone VARCHAR(255),
  role VARCHAR(255) DEFAULT 'Student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Students Directory Table (Legacy / Extended Profiles)
CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  reg_num VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Complaints Table (Grievances, Symptoms, Emergency SOS, Live GPS, Full Caller Contact Info)
CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  user_type VARCHAR(255) NOT NULL,
  user_id INTEGER,
  reg_num VARCHAR(255),
  name VARCHAR(255),
  phone VARCHAR(255),
  category VARCHAR(255) DEFAULT 'General Health',
  priority VARCHAR(255) DEFAULT 'Normal',
  location VARCHAR(255),
  gps_coords VARCHAR(255),
  maps_link VARCHAR(255),
  device_info VARCHAR(255),
  description TEXT NOT NULL,
  emergency INTEGER DEFAULT 0,
  status VARCHAR(255) DEFAULT 'Under Review',
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Login Activity & Multi-Device Tracking Table
CREATE TABLE IF NOT EXISTS login_activity (
  id SERIAL PRIMARY KEY,
  reg_num VARCHAR(255) NOT NULL,
  action VARCHAR(255) DEFAULT 'Logged In',
  device_type VARCHAR(255),
  browser VARCHAR(255),
  ip_address VARCHAR(255),
  user_agent TEXT,
  status VARCHAR(255) DEFAULT 'Active',
  last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
