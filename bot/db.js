// bot/db.js
const Database = require('better-sqlite3');
const db = new Database('./modbot.sqlite');

// Tickets table
// status: open/confirmed/rejected/closed
// type: abuse/report

db.prepare(`CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT,
  user_id TEXT,
  username TEXT,
  type TEXT,
  status TEXT,
  evidence TEXT,
  attachment_url TEXT,
  created_at TEXT,
  channel_id TEXT,
  log_json TEXT DEFAULT '{}'
)`).run();

db.prepare(`CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER,
  action TEXT,
  actor TEXT,
  message TEXT,
  timestamp TEXT
)`).run();

db.prepare(`CREATE TABLE IF NOT EXISTS guild_settings (
  guild_id TEXT PRIMARY KEY,
  staff_channel_id TEXT,
  staff_role_ids TEXT
)`).run();

module.exports = db;
