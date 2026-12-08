// Anti-nuke: delecao de canais
const antiNuke = require('../automod/antiNuke');

module.exports = {
  name: 'channelDelete',
  async execute(channel) {
    if (!channel.guild) return;
    const audit = await channel.guild.fetchAuditLogs({ type: 12, limit: 1 }).catch(() => null);
    const culprit = audit && audit.entries.first() ? audit.entries.first().executor : null;
    await antiNuke.handleChannelDelete(channel, culprit);
  }
};