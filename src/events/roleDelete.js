// Anti-nuke: delecao de cargos
const antiNuke = require('../automod/antiNuke');

module.exports = {
  name: 'roleDelete',
  async execute(role) {
    if (!role.guild) return;
    const audit = await role.guild.fetchAuditLogs({ type: 32, limit: 1 }).catch(() => null);
    const culprit = audit && audit.entries.first() ? audit.entries.first().executor : null;
    await antiNuke.handleRoleDelete(role, culprit);
  }
};