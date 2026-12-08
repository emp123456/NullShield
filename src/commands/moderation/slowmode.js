const { SlashCommandBuilder, ChannelType } = require('discord.js');
const logger = require('../../services/logger');
const { COLORS } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Define o modo lento de um canal')
    .addIntegerOption((o) => o.setName('segundos').setDescription('Tempo em segundos entre mensagens (0 desativa)').setMinValue(0).setMaxValue(21600).setRequired(true))
    .addChannelOption((o) => o.setName('canal').setDescription('Canal (padrao: atual)').setRequired(false)),

  async execute(interaction, ctx) {
    const seconds = interaction.options.getInteger('segundos');
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    if (!channel.isTextBased() || channel.type === ChannelType.GuildVoice) {
      return interaction.reply({ content: 'Este comando so funciona em canais de texto.', ephemeral: true });
    }
    await channel.setRateLimitPerUser(seconds);
    await logger.modLog(interaction.client, interaction.guild, {
      title: 'SLOWMODE ALTERADO',
      color: COLORS.INFO,
      fields: [
        { name: 'Canal', value: `${channel}`, inline: true },
        { name: 'Segundos', value: String(seconds), inline: true },
        logger.moderatorField(interaction.member)
      ]
    });
    await interaction.reply({ content: seconds > 0 ? `🐌 Slowmode de ${seconds}s definido em ${channel}.` : `🐌 Slowmode removido de ${channel}.`, ephemeral: true });
  }
};