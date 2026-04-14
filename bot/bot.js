// bot/bot.js
require('dotenv').config();
const { Client, GatewayIntentBits, Partials, REST, Routes, ChannelType, PermissionsBitField, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ButtonBuilder, ButtonStyle, Events, InteractionType, EmbedBuilder } = require('discord.js');
const db = require('./db');
const setupCommand = require('./commands/setup');
const publishCommand = require('./commands/publish');
const ticketWorkflow = require('./ticketWorkflow');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel]
});

client.once('ready', () => {
  console.log('✅ Modbot ready as', client.user.tag);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === 'modbot') {
      if (interaction.options.getSubcommand() === 'setup') return setupCommand(interaction, db);
      if (interaction.options.getSubcommand() === 'publish') return publishCommand(interaction, db);
    }
  }
  // Buttons and Modals for ticketing
  return ticketWorkflow(interaction, db, client);
});

// Deploy slash commands on startup if needed
async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  const commands = [
    {
      name: 'modbot',
      description: 'Modbot setup/publish',
      options: [
        {
          type: 1, // SUB_COMMAND
          name: 'setup',
          description: 'Configure staff channel/roles',
          options: [
            {
              type: 7, // CHANNEL
              name: 'staff_channel',
              description: 'Staff channel',
              required: true
            },
            {
              type: 3, // STRING
              name: 'staff_roles',
              description: 'Comma-separated staff role IDs',
              required: true
            }
          ]
        },
        {
          type: 1, // SUB_COMMAND
          name: 'publish',
          description: 'Publish modbot ticket button',
          options: []
        },
      ]
    }
  ];
  try {
    await rest.put(
      Routes.applicationGuildCommands(
        (await rest.get(Routes.user())).id,
        process.env.GUILD_ID
      ),
      { body: commands },
    );
    console.log('✅ Slash commands registered');
  } catch (e) {
    console.error('Slash command registration failed:', e);
  }
}

registerCommands();
client.login(process.env.DISCORD_TOKEN);
