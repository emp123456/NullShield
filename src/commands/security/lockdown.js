const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const antiRaid = require('../../automod/antiRaid');
const logger = require('../../services/logger');
const cases = require('../../services/cases');
const { COLORS, formatDuration } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lockdown')
    .setDescription('Congela o servidor (bloqueia mensagens) ou libera')
    .addStringOption((o) =>
      o
        .setName('acao')
        .setDescription('on = congelar, off = liberar')
        .addChoices({ name: 'Ativar', value: 'on' }, { name: 'Desativar', value: 'off' })
        .setRequired(true)
    )
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),

  async execute(interaction, ctx) {
    const action = interaction.options.getString('acao');
    const reason = interaction.options.getString('motivo') || 'Lockdown manual';
    await interaction.deferReply({ ephemeral: true });

    if (action === 'on') {
      if (antiRaid.isLockedDown(interaction.guild.id)) {
        return interaction.editReply({ content: 'O servidor ja esta em lockdown.' });
      }
      const channels = await antiRaid.enableLockdown(interaction.guild, { reason });
      const record = cases.createCase(interaction.guild.id, {
        type: 'lockdown',
        userId: null,
        moderatorId: interaction.member.id,
        reason
      });
      await logger.modLog(interaction.client, interaction.guild, {
        title: `Caso #${record.number} - LOCKDOWN ATIVADO`,
        color: COLORS.RAID,
        fields: [
          { name: 'Canais bloqueados', value: String(channels.length), inline: true },
          logger.moderatorField(interaction.member),
          logger.reasonField(reason)
        ],
        footer: 'PingHost | Moderação - Lockdown'
      });
      const embed = new EmbedBuilder()
        .setColor(COLORS.RAID)
        .setTitle('🔒 SERVIDOR EM LOCKDOWN')
        .setDescription(`Nenhuma mensagem pode ser enviada por enquanto.\n**Motivo:** ${reason}\nUse \`/lockdown off\` para liberar.`);
      await interaction.editReply({ content: `🔒 Lockdown ativado em ${channels.length} canais. Caso #${record.number}.` });
      if (interaction.guild?.channels?.cache && interaction.guild.roles?.everyone) {
        const channel = interaction.guild.channels.cache.find((c) => c.isTextBased() && c.permissionsFor(interaction.guild.roles.everyone).has('SendMessages'));
        await channel?.send({ embeds: [embed] }).catch(() => {});
      }
    } else {
      const released = await antiRaid.disableLockdown(interaction.guild);
      if (released === 0) {
        return interaction.editReply({ content: 'O servidor nao estava em lockdown.' });
      }
      const record = cases.createCase(interaction.guild.id, {
        type: 'lockdown',
        userId: null,
        moderatorId: interaction.member.id,
        reason: `Lockdown encerrado: ${reason}`
      });
      await logger.modLog(interaction.client, interaction.guild, {
        title: `Caso #${record.number} - LOCKDOWN ENCERRADO`,
        color: COLORS.SUCCESS,
        fields: [{ name: 'Canais liberados', value: String(released), inline: true }, logger.moderatorField(interaction.member)]
      });
      await interaction.editReply({ content: `🔓 Lockdown encerrado (${released} canais liberados). Caso #${record.number}.` });
    }
  }
};