# Discord Modbot MVP Scaffold

## Overview
This project includes a basic Discord moderation/ticket bot with SQLite persistence and a local dashboard for guild staff. Ticket types enabled: Abuse / Report. Safe mode (logs + staff only messaging).

## Features
- Discord bot using discord.js
- Commands: `/modbot setup`, `/modbot publish`
- Ticket workflow via button & evidence modal
- Tickets are created in channels: `ticket-<user>-<counter>`
- Recommendation (Confirm/Reject) as a single interaction card
- Full audit log for actions

- Local dashboard (localhost only):
  - Simple local secret-key auth
  - Configure staff channel, list tickets, detail view (evidence + audit log)

## Setup
1. `cp .env.example .env` and fill in your details
2. `npm install`
3. `node bot/bot.js` (run the Discord bot)
4. `node dashboard/server.js` (run the local dashboard, default http://localhost:3000)

## Requirements
- Node.js v18+

---
This is a starter/scaffold only. Production use requires further audit and security hardening.
