const { ContextMenuCommandBuilder, ApplicationCommandType, EmbedBuilder } = require('discord.js');
const cases = require('../services/cases');
const { COLORS, formatDuration, timeAgo } = require('../utils/constants');

const TYPE_LABELS = {
  ban: 'Banimento', unban: 'Unban', kick: 'Expulsao', timeout: 'Timeout',
  warn: 'Advertencia', purge: 'Limpeza', spam: 'Anti-spam', mention: 'Mentions',
  link: 'Links', invite: 'Convites', profanity: 'Palavroes', caps: 'Maiusculas',
  zalgo: 'Zalgo', emoji: 'Emoji', attachment: 'Anexos', phishing: 'Phishing'
};

module.exports = {
  data: new ContextMenuCommandBuilder()
    .setName('Ver historico de moderacao')
    .setType(ApplicationCommandType.User),

  async execute(interaction) {
    const target = interaction.targetUser;
    const all = cases.getCases(interaction.guild.id, target.id);
    if (all.length === 0) {
      return interaction.reply({ content: `${target} nao possui historico de infracao.`, ephemeral: true });
    }
    const recent = all.slice(-15).reverse();
    const embed = new EmbedBuilder()
      .setColor(COLORS.CASE)
      .setTitle(`Historico de ${target.username}`)
      .setDescription(`${target} (\`${target.id}\`) - ${all.length} registro(s)`)
      .setTimestamp();
    for (const c of recent) {
      embed.addFields({
        name: `#${c.number} ${TYPE_LABELS[c.type] || c.type}${c.durationMs ? ` (${formatDuration(c.durationMs)})` : ''}`,
        value: `${c.reason}\n${timeAgo(c.timestamp)}`,
        inline: false
      });
    }
    if (all.length > 15) embed.setFooter({ text: `Mostrando 15 de ${all.length}` });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};