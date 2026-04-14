// bot/commands/setup.js
module.exports = async (interaction, db) => {
  const channel = interaction.options.getChannel('staff_channel');
  const staffRoles = interaction.options.getString('staff_roles').split(',').map(r => r.trim());

  db.prepare('INSERT OR REPLACE INTO guild_settings (guild_id, staff_channel_id, staff_role_ids) VALUES (?, ?, ?)')
    .run(interaction.guildId, channel.id, staffRoles.join(','));

  await interaction.reply({ content: `✅ Staff channel set to <#${channel.id}>. Staff roles: ${staffRoles.map(r=>`<@&${r}>`).join(', ')}`, ephemeral: true });
};
