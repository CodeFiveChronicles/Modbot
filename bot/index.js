require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection, ChannelType, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, AttachmentBuilder } = require('discord.js');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// ENV VARS
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const PREFIX = process.env.BOT_PREFIX || '/modbot';
const DB_PATH = process.env.DATABASE_PATH || '../data/modbot.sqlite';

// Setup DB
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) throw err;
});

// Create tables if missing
function initDB() {
  db.run(`CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT,
    user_id TEXT,
    ticket_type TEXT,
    channel_id TEXT,
    status TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS evidence (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER,
    description TEXT,
    attachments TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER,
    staff_id TEXT,
    action TEXT,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    staff_channel_id TEXT
  )`);
}

initDB();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction]
});

client.once('ready', () => {
  console.log('ModBot ready');
});

// Slash command /modbot setup, /modbot ticketbutton
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand() && !interaction.isButton() && !interaction.isModalSubmit()) return;
  
  // --- /modbot SETUP ---
  if (interaction.isChatInputCommand() && interaction.commandName === 'modbot') {
    const sub = interaction.options.getSubcommand();
    if (sub === 'setup') {
      const staffChannel = interaction.options.getChannel('staff_channel');
      db.run('INSERT OR REPLACE INTO guild_settings (guild_id, staff_channel_id) VALUES (?, ?)', [interaction.guild.id, staffChannel.id]);
      await interaction.reply({content: `Staff channel set to <#${staffChannel.id}>`, ephemeral: true});
    }
    if (sub === 'ticketbutton') {
      // Post the ticket button
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('create_ticket').setLabel('Create Ticket').setStyle(ButtonStyle.Primary)
      );
      await interaction.reply({ content: 'Click to create a ticket:', components: [row], ephemeral: false });
    }
  }

  // --- Create Ticket Button ---
  if (interaction.isButton() && interaction.customId === 'create_ticket') {
    // Only one ticket type in V1
    const modal = new ModalBuilder()
      .setCustomId('ticket_modal')
      .setTitle('Create Ticket')
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder().setCustomId('desc').setLabel('Describe the issue').setStyle(TextInputStyle.Paragraph).setRequired(true)
        ),
        // Optionally add more fields here
      );
    await interaction.showModal(modal);
  }

  // --- Ticket Modal Submission ---
  if (interaction.isModalSubmit() && interaction.customId === 'ticket_modal') {
    // Ticket Type: Only 'Abuse/Report' in V1
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;
    // Next ticket number
    db.get('SELECT COUNT(*) as count FROM tickets WHERE guild_id = ?', [guildId], (err, row) => {
      const ticketNum = row ? row.count + 1 : 1;
      const ticketChannelName = `ticket-${interaction.user.username}-${ticketNum}`;
      interaction.guild.channels.create({
        name: ticketChannelName,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: interaction.guild.roles.everyone, deny: [PermissionsBitField.Flags.ViewChannel] },
          { id: userId, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles] },
          // TODO: Give staff role permissions
        ]
      }).then((channel) => {
        db.run('INSERT INTO tickets (guild_id, user_id, ticket_type, channel_id, status) VALUES (?, ?, ?, ?, ?)',
          [guildId, userId, 'Abuse/Report', channel.id, 'open'], function(err) {
          if (err) throw err;
          // Save evidence
          db.run('INSERT INTO evidence (ticket_id, description, attachments) VALUES (?, ?, ?)',
            [this.lastID, interaction.fields.getTextInputValue('desc'), /* TODO: Handle attachments (see below) */ null]);
          // Fetch staff channel
          db.get('SELECT staff_channel_id FROM guild_settings WHERE guild_id = ?', [guildId], (err, row) => {
            if (row && row.staff_channel_id) {
              const staffMsg = {
                content: `New ticket <#${channel.id}> from <@${userId}>`,
                components: [
                  new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`rec_confirm_${this.lastID}`).setLabel('Confirm').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId(`rec_reject_${this.lastID}`).setLabel('Reject').setStyle(ButtonStyle.Danger)
                  )
                ]
              };
              interaction.guild.channels.fetch(row.staff_channel_id).then(staffCh => staffCh.send(staffMsg));
            }
          });
        });
        interaction.reply({content: `Ticket created: <#${channel.id}>`, ephemeral: true});
      });
    });
  }

  // --- Confirm/Reject Recommendation Buttons ---
  if (interaction.isButton() && (interaction.customId.startsWith('rec_confirm_') || interaction.customId.startsWith('rec_reject_'))) {
    const [action, ticketId] = interaction.customId.split('_').slice(1);
    const staffId = interaction.user.id;
    const newStatus = action === 'confirm' ? 'confirmed' : 'rejected';
    db.run('UPDATE tickets SET status = ? WHERE id = ?', [newStatus, ticketId]);
    db.run('INSERT INTO audit_log (ticket_id, staff_id, action, reason) VALUES (?, ?, ?, ?)', [ticketId, staffId, newStatus, null]);
    await interaction.reply({content: `Ticket ${newStatus}.`, ephemeral: true});
  }
});

client.login(TOKEN);
