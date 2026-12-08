const { SlashCommandBuilder } = require('discord.js');
const settings = require('../../services/settings');
const antiRaid = require('../../automod/antiRaid');
const logger = require('../../services/logger');
const cases = require('../../services/cases');
const { COLORS } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('raidmode')
    .setDescription('Ativa/desativa manualmente o modo raid (lockdown preventivo)'),

  async execute(interaction) {
    const config = settings.get(interaction.guild.id);
    const currentlyActive = antiRaid.isInRaidMode(interaction.guild.id) || antiRaid.isLockedDown(interaction.guild.id);

    if (currentlyActive) {
      await antiRaid.disableLockdown(interaction.guild);
      antiRaid.raidModeGuilds.delete(interaction.guild.id);
      await logger.modLog(interaction.client, interaction.guild, {
        title: 'MODO RAID DESATIVADO',
        color: COLORS.SUCCESS,
        fields: [logger.moderatorField(interaction.member)]
      });
      return interaction.reply({ content: '✅ Modo raid desativado. Servidor liberado.', ephemeral: true });
    }

    config.security.antiRaid.enabled = true;
    settings.save(interaction.guild.id, config);
    antiRaid.raidModeGuilds.add(interaction.guild.id);
    const channels = await antiRaid.enableLockdown(interaction.guild, { reason: 'Modo raid manual' });
    const record = cases.createCase(interaction.guild.id, {
      type: 'lockdown',
      userId: null,
      moderatorId: interaction.member.id,
      reason: 'Modo raid manual ativado'
    });
    await logger.modLog(interaction.client, interaction.guild, {
      title: `Caso #${record.number} - MODO RAID ATIVADO MANUALMENTE`,
      color: COLORS.RAID,
      fields: [
        { name: 'Canais bloqueados', value: String(channels.length), inline: true },
        logger.moderatorField(interaction.member),
        logger.reasonField('Prevencao de ataque. Use /raidmode para liberar.')
      ]
    });
    await interaction.reply({ content: `🚨 Modo raid ativado. ${channels.length} canais bloqueados. Use /raidmode para liberar. Caso #${record.number}.`, ephemeral: true });
  }
};