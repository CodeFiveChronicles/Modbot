require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple auth middleware
const DASHBOARD_SECRET = process.env.DASHBOARD_SECRET || 'supersecretshared';
app.use((req, res, next) => {
  if (req.headers['x-dashboard-secret'] !== DASHBOARD_SECRET) {
    return res.status(401).send('Unauthorized');
  }
  next();
});

const DB_PATH = process.env.DATABASE_PATH || '../data/modbot.sqlite';
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) throw err;
});

// --- Settings ---
app.get('/settings/:guild_id', (req, res) => {
  db.get('SELECT * FROM guild_settings WHERE guild_id = ?', [req.params.guild_id], (err, row) => {
    if (err) return res.status(500).send('DB Error');
    res.json(row || {});
  });
});

app.post('/settings/:guild_id', (req, res) => {
  const staff_channel_id = req.body.staff_channel_id;
  db.run('INSERT OR REPLACE INTO guild_settings (guild_id, staff_channel_id) VALUES (?, ?)', [req.params.guild_id, staff_channel_id], (err) => {
    if (err) return res.status(500).send('DB Error');
    res.json({ ok: true });
  });
});

// --- Tickets ---
app.get('/tickets/:guild_id', (req, res) => {
  db.all('SELECT * FROM tickets WHERE guild_id = ?', [req.params.guild_id], (err, rows) => {
    if (err) return res.status(500).send('DB Error');
    res.json(rows);
  });
});

app.get('/ticket/:id', (req, res) => {
  db.get('SELECT * FROM tickets WHERE id = ?', [req.params.id], (err, ticket) => {
    if (err || !ticket) return res.status(404).send('Ticket not found');
    db.all('SELECT * FROM evidence WHERE ticket_id = ?', [ticket.id], (err, evidence) => {
      if (err) evidence = [];
      db.all('SELECT * FROM audit_log WHERE ticket_id = ?', [ticket.id], (err, audit) => {
        if (err) audit = [];
        res.json({ ticket, evidence, audit });
      });
    });
  });
});

// TODO: Implement ticket recommendation updates, screenshot/evidence attachment display, and basic HTML UI.

app.listen(process.env.PORT || 3000, () => {
  console.log('Dashboard running');
});
