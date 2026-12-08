// Saida de membro: deteccao de kicks em massa + log de saida
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const antiNuke = require('../automod/antiNuke');
const { EmbedBuilder } = require('discord.js');
const { COLORS } = require('../utils/constants');

module.exports = {
  name: 'guildMemberRemove',
  async execute(member) {
    if (!member.guild) return;

    // Anti-nuke: detecta kicks em massa
    await antiNuke.handleMemberRemove(member);

    const config = settings.get(member.guild.id);
    logStore.add('memberLeave', member.guild, {
      userId: member.id,
      userTag: member.user ? member.user.tag : 'desconhecido',
      memberCount: member.guild.memberCount
    });

    if (config.logging && config.logging.memberLeaves) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.MUTE)
        .setTitle('👋 Membro saiu')
        .setDescription(`${member.user ? `${member.user} (\`${member.id}\`)` : `\`${member.id}\``}`)
        .addFields({ name: 'Total de membros', value: String(member.guild.memberCount), inline: true })
        .setTimestamp();
      await logger.eventLog(member.client, member.guild, embed);
    }
  }
};