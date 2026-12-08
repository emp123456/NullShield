const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const cases = require('../../services/cases');
const { COLORS, formatDuration, timeAgo } = require('../../utils/constants');

const TYPE_LABELS = {
  ban: 'Banimento',
  unban: 'Unban',
  kick: 'Expulsao',
  timeout: 'Timeout',
  warn: 'Advertencia',
  purge: 'Limpeza',
  spam: 'Anti-spam',
  mention: 'Mentions',
  link: 'Links',
  invite: 'Convites',
  profanity: 'Palavroes',
  caps: 'Maiusculas',
  zalgo: 'Zalgo',
  emoji: 'Emoji spam',
  attachment: 'Anexos',
  phishing: 'Phishing'
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('history')
    .setDescription('Mostra o historico de infracao de um usuario')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a consultar').setRequired(true)),

  async execute(interaction) {
    const user = interaction.options.getUser('usuario');
    const all = cases.getCases(interaction.guild.id, user.id);
    if (all.length === 0) {
      return interaction.reply({ content: `${user} nao possui historico de infracao.`, ephemeral: true });
    }
    const recent = all.slice(-15).reverse();
    const embed = new EmbedBuilder()
      .setColor(COLORS.CASE)
      .setTitle(`Historico de ${user.username}`)
      .setDescription(`${user} (\`${user.id}\`) - ${all.length} registro(s)`)
      .setTimestamp();
    for (const c of recent) {
      const label = TYPE_LABELS[c.type] || c.type;
      const dur = c.durationMs ? ` (${formatDuration(c.durationMs)})` : '';
      embed.addFields({
        name: `#${c.number} ${label}${dur}`,
        value: `${c.reason}\n${timeAgo(c.timestamp)}`,
        inline: false
      });
    }
    if (all.length > 15) embed.setFooter({ text: `Mostrando 15 de ${all.length}` });
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};