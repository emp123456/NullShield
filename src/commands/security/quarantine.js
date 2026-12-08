const { SlashCommandBuilder } = require('discord.js');
const antiNuke = require('../../automod/antiNuke');
const cases = require('../../services/cases');
const logger = require('../../services/logger');
const settings = require('../../services/settings');
const { COLORS } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('quarantine')
    .setDescription('Isola um usuario: remove todos os cargos e o restringe')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a isolar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),

  async execute(interaction, ctx) {
    const target = await interaction.guild.members.fetch(interaction.options.getUser('usuario').id).catch(() => null);
    if (!target) return interaction.reply({ content: 'Usuario nao esta no servidor.', ephemeral: true });
    const reason = interaction.options.getString('motivo') || 'Quarentena aplicada por moderador';
    await interaction.deferReply({ ephemeral: true });

    const removedRoles = await antiNuke.quarantineMember(interaction.guild, target);
    const record = cases.createCase(interaction.guild.id, {
      type: 'quarantine',
      userId: target.id,
      moderatorId: interaction.member.id,
      reason,
      detail: removedRoles ? { removedRoles: removedRoles.length } : null
    });
    await logger.modLog(interaction.client, interaction.guild, {
      title: `Caso #${record.number} - QUARENTENA`,
      color: COLORS.RAID,
      fields: [
        logger.userField(target),
        logger.moderatorField(interaction.member),
        removedRoles ? { name: 'Cargos removidos', value: String(removedRoles.length), inline: true } : null,
        logger.reasonField(reason)
      ],
      footer: 'PingHost | Moderação - Quarentena'
    });
    await interaction.editReply({
      content: `🚧 ${target} colocado em quarentena${removedRoles ? ` (${removedRoles.length} cargos removidos)` : ''}. Caso #${record.number}.`
    });
  }
};