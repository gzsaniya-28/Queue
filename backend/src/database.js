import './config.js';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const filename = process.env.DB_PATH || fileURLToPath(new URL('../database/queueless.sqlite', import.meta.url));
fs.mkdirSync(path.dirname(filename), { recursive: true });
export const db = new DatabaseSync(filename);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.transaction = fn => (...args) => {
  db.exec('BEGIN IMMEDIATE');
  try { const result=fn(...args); db.exec('COMMIT'); return result; }
  catch(error) { db.exec('ROLLBACK'); throw error; }
};
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','teacher','staff','admin')), department TEXT, usn TEXT, designation TEXT, availability TEXT DEFAULT 'unavailable', is_active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS service_centres(id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT, location TEXT, is_active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS services(id INTEGER PRIMARY KEY, name TEXT NOT NULL, centre_id INTEGER NOT NULL REFERENCES service_centres(id), average_service_minutes INTEGER NOT NULL DEFAULT 5, is_active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS counters(id INTEGER PRIMARY KEY, name TEXT NOT NULL, centre_id INTEGER NOT NULL REFERENCES service_centres(id), assigned_staff_id INTEGER REFERENCES users(id), is_active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS queue_sequences(service_id INTEGER PRIMARY KEY REFERENCES services(id), day TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS queue_tokens(id INTEGER PRIMARY KEY, token_number TEXT NOT NULL, student_id INTEGER NOT NULL REFERENCES users(id), service_id INTEGER NOT NULL REFERENCES services(id), counter_id INTEGER REFERENCES counters(id), status TEXT NOT NULL CHECK(status IN ('waiting','called','serving','completed','skipped','cancelled')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_queue_per_student ON queue_tokens(student_id) WHERE status IN ('waiting','called','serving');
CREATE TABLE IF NOT EXISTS meeting_sequences(day TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS meeting_requests(id INTEGER PRIMARY KEY, meeting_token TEXT NOT NULL UNIQUE, student_id INTEGER NOT NULL REFERENCES users(id), teacher_id INTEGER NOT NULL REFERENCES users(id), reason TEXT NOT NULL, meeting_type TEXT NOT NULL, requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, scheduled_at TEXT, status TEXT NOT NULL CHECK(status IN ('pending','accepted','scheduled','rejected','in_progress','completed','cancelled')), teacher_response TEXT);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS queue_service_status ON queue_tokens(service_id,status,created_at);
CREATE INDEX IF NOT EXISTS meetings_teacher_status ON meeting_requests(teacher_id,status);
`);
