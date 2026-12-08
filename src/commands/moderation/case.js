const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const cases = require('../../services/cases');
const { COLORS, formatDuration, timeAgo } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('case')
    .setDescription('Mostra detalhes de um caso de moderacao')
    .addIntegerOption((o) => o.setName('numero').setDescription('Numero do caso').setRequired(true)),

  async execute(interaction) {
    const number = interaction.options.getInteger('numero');
    const record = cases.getCase(interaction.guild.id, number);
    if (!record) {
      return interaction.reply({ content: `Caso #${number} nao encontrado.`, ephemeral: true });
    }
    const embed = new EmbedBuilder()
      .setColor(COLORS.CASE)
      .setTitle(`Caso #${record.number}`)
      .addFields(
        { name: 'Tipo', value: record.type, inline: true },
        { name: 'Usuario', value: record.userId ? `<@${record.userId}> (\`${record.userId}\`)` : 'Sistema', inline: true },
        { name: 'Moderador', value: record.moderatorId ? `<@${record.moderatorId}>` : 'Automatico (bot)', inline: true },
        record.durationMs ? { name: 'Duracao', value: formatDuration(record.durationMs), inline: true } : null,
        { name: 'Motivo', value: record.reason, inline: false },
        { name: 'Quando', value: `<t:${Math.floor(record.timestamp / 1000)}:F> (${timeAgo(record.timestamp)})`, inline: true }
      )
      .setTimestamp();
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};