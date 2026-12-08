const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Remove o banimento de um usuario')
    .addStringOption((o) => o.setName('usuario').setDescription('ID do usuario a desbanir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),

  async execute(interaction, ctx) {
    const userId = interaction.options.getString('usuario');
    const reason = interaction.options.getString('motivo');
    if (!/^\d{15,20}$/.test(userId)) {
      return interaction.reply({ content: 'Informe o **ID** numerico do usuario.', ephemeral: true });
    }
    const ban = await interaction.guild.bans.fetch(userId).catch(() => null);
    if (!ban) return interaction.reply({ content: 'Este usuario nao esta banido.', ephemeral: true });
    await interaction.deferReply({ ephemeral: true });
    try {
      const record = await mod.unban(interaction.client, interaction.guild, userId, interaction.member, { reason });
      await interaction.editReply({ content: `✅ <@${userId}> desbanido. Caso #${record.number}.` });
    } catch (err) {
      await interaction.editReply({ content: `❌ Falha ao desbanir: ${err.message}` });
    }
  }
};