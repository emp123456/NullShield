const { SlashCommandBuilder } = require('discord.js');
const cases = require('../../services/cases');
const logger = require('../../services/logger');
const settings = require('../../services/settings');
const { COLORS } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unwarn')
    .setDescription('Remove uma advertencia especifica de um usuario')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario').setRequired(true))
    .addIntegerOption((o) => o.setName('caso').setDescription('Numero do caso a remover').setRequired(true)),

  async execute(interaction) {
    const user = interaction.options.getUser('usuario');
    const number = interaction.options.getInteger('caso');
    const removed = cases.removeCase(interaction.guild.id, number);
    if (!removed) {
      return interaction.reply({ content: `Caso #${number} nao encontrado.`, ephemeral: true });
    }
    if (removed.userId !== user.id) {
      return interaction.reply({ content: `O caso #${number} pertence a outro usuario.`, ephemeral: true });
    }
    const strikes = cases.countActiveStrikes(interaction.guild.id, user.id);
    await logger.modLog(interaction.client, interaction.guild, {
      title: `Caso #${number} REMOVIDO`,
      color: COLORS.SUCCESS,
      fields: [
        { name: 'Usuario', value: `${user} (\`${user.id}\`)`, inline: true },
        logger.moderatorField(interaction.member),
        { name: 'Strikes restantes', value: String(strikes), inline: true },
        logger.reasonField(`Advertencia "${removed.reason}" anulada`)
      ],
      footer: 'PingHost | Moderação - Sistema de strikes'
    });
    await interaction.reply({ content: `✅ Caso #${number} removido de ${user}. Strikes restantes: ${strikes}.`, ephemeral: true });
  }
};