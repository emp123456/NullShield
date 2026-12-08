// Anti-nuke: bans em massa
const antiNuke = require('../automod/antiNuke');

module.exports = {
  name: 'guildBanAdd',
  async execute(ban) {
    if (!ban.guild) return;
    await antiNuke.handleGuildBanAdd(ban);
  }
};