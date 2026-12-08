const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Aplica uma advertencia (strike) em um usuario')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a advertir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo da advertencia').setRequired(true)),

  async execute(interaction, ctx) {
    const target = interaction.options.getUser('usuario');
    const reason = interaction.options.getString('motivo');
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (member && !mod.canModerate(interaction.member, member)) {
      return interaction.reply({ content: 'Voce nao pode advertir este usuario (hierarquia de cargos).', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    const record = await mod.warn(interaction.client, interaction.guild, member || target, interaction.member, { reason });
    const strikes = ctx.cases.countActiveStrikes(interaction.guild.id, target.id);
    const extra = strikes >= ctx.settings.get(interaction.guild.id).strikes.timeoutAt ? '\n⚠️ Strike escalonado pelo sistema automatico.' : '';
    await interaction.editReply({ content: `✅ Advertencia aplicada a ${target}. Caso #${record.number}. Total: ${strikes} strikes.${extra}` });
  }
};