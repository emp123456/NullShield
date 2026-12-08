const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulsa um usuario do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a expulsar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo da expulsao').setRequired(false)),

  async execute(interaction, ctx) {
    const target = interaction.options.getUser('usuario');
    const reason = interaction.options.getString('motivo');
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (member && !mod.canModerate(interaction.member, member)) {
      return interaction.reply({ content: 'Voce nao pode expulsar este usuario (hierarquia de cargos).', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const record = await mod.kick(interaction.client, interaction.guild, member, interaction.member, { reason });
      await interaction.editReply({ content: `✅ ${target} expulso. Caso #${record.number}.` });
    } catch (err) {
      await interaction.editReply({ content: `❌ Falha ao expulsar: ${err.message}` });
    }
  }
};