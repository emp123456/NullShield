// Anti-nuke: monitora eventos destrutivos (deletar canais/cargos, bans/kicks em massa)
// e age antes que o servidor seja destruido. So age quando o THRESHOLD e atingido,
// portanto acoes isoladas de admin nao disparam nada.
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const moderation = require('../services/moderation');
const { COLORS } = require('../utils/constants');

const events = new Map(); // guildId -> array de { type, userId, time }

function push(guildId, type, userId) {
  const now = Date.now();
  const arr = events.get(guildId) || [];
  arr.push({ type, userId, time: now });
  events.set(guildId, arr);
  setTimeout(() => {
    const current = events.get(guildId) || [];
    events.set(guildId, current.filter((e) => e.time > now - 10000));
  }, 11000).unref();
}

function countInWindow(guildId, type, windowSec) {
  const cutoff = Date.now() - windowSec * 1000;
  return (events.get(guildId) || []).filter((e) => e.type === type && e.time > cutoff).length;
}

function userCountInWindow(guildId, type, windowSec) {
  const cutoff = Date.now() - windowSec * 1000;
  const set = new Set((events.get(guildId) || []).filter((e) => e.type === type && e.time > cutoff).map((e) => e.userId));
  return set.size;
}

async function evaluate(guild, type, culprit) {
  const config = settings.get(guild.id);
  const antiNuke = config.security && config.security.antiNuke;
  if (!antiNuke || antiNuke.enabled === false) return;
  if (!culprit) return;

  // Nao age contra membros com permissao total (proprietario etc)
  if (culprit && culprit.permissions && culprit.permissions.has('Administrator') && culprit.id === guild.ownerId) return;
  if (culprit && culprit.id === guild.ownerId) return;

  const windowSec = antiNuke.windowSec || 10;
  const limits = {
    channelDelete: antiNuke.channelDeletes || 3,
    roleDelete: antiNuke.roleDeletes || 3,
    memberBan: antiNuke.memberBans || 3,
    memberKick: antiNuke.memberKicks || 5
  };
  const count = countInWindow(guild.id, type, windowSec);
  const limit = limits[type];
  if (!limit || count < limit) return;

  const action = antiNuke.action || 'quarantine';
  const member = typeof culprit.fetch === 'function' ? culprit : guild.members.cache.get(culprit);

  await logger.modLog(guild.client, guild, {
    title: '⚠️ POSSIVEL NUKE DETECTADO',
    color: COLORS.RAID,
    fields: [
      { name: 'Evento', value: typeLabel(type), inline: true },
      { name: 'Ocorrencias', value: `${count} em ${windowSec}s`, inline: true },
      { name: 'Limite', value: String(limit), inline: true },
      logger.userField(member || culprit, 'Responsavel'),
      logger.reasonField('Acao automatica anti-nuke aplicada.')
    ],
    footer: 'PingHost | Moderação - Anti-nuke'
  });

  logStore.add('nuke', guild, {
    type,
    count,
    windowSec,
    culpritId: culprit ? culprit.id : null,
    action
  });

  if (action === 'quarantine') {
    await quarantineMember(guild, member).catch(() => {});
  } else if (action === 'kick' && member && member.kickable) {
    await member.kick('[Anti-nuke] Acao destrutiva em massa').catch(() => {});
  } else if (action === 'ban' && member && member.bannable) {
    await member.ban({ reason: '[Anti-nuke] Acao destrutiva em massa' }).catch(() => {});
  }

  // Auto-reversão: congela o servidor e restaura cargos/canais/bans do último backup
  if (antiNuke.autoRevert) {
    await autoRevertGuild(guild, type, count).catch(() => {});
  }
}

// Restaura o servidor a partir do último snapshot (anti-raid: "volta pra como estava antes").
// Trava concorrente por guild para não restaurar duas vezes ao mesmo tempo.
const restoreLocks = new Set();

async function autoRevertGuild(guild, type, count) {
  if (restoreLocks.has(guild.id)) return;
  const serverBackup = require('../services/serverBackup');
  const antiRaid = require('./antiRaid');
  const backupCfg = serverBackup.backupConfig(guild.id);
  if (backupCfg.enabled === false || backupCfg.autoRestore === false) return;
  const snapshot = serverBackup.getSnapshot(guild.id, 'latest');
  if (!snapshot) {    await logger.modLog(guild.client, guild, {
      title: '⚠️ AUTO-RESTORE SEM BACKUP',
      color: COLORS.WARN,
      fields: [
        logger.reasonField('Nuke detectado com autoRevert ligado, mas nenhum snapshot existe ainda. Use /backup criar para gerar o primeiro.')
      ],
      footer: 'PingHost | Moderação - Anti-nuke'
    }).catch(() => {});
    return;
  }

  restoreLocks.add(guild.id);
  try {
    // 1) Congela tudo para o atacante não continuar destruindo durante o restore
    if (!antiRaid.isLockedDown(guild.id)) {
      await antiRaid.enableLockdown(guild, { reason: 'Anti-nuke: lockdown durante restauração' }).catch(() => {});
    }

    await logger.modLog(guild.client, guild, {
      title: '♻️ RESTAURAÇÃO AUTOMÁTICA INICIADA',
      color: COLORS.RAID,
      fields: [
        { name: 'Evento', value: typeLabel(type), inline: true },
        { name: 'Ocorrencias', value: String(count), inline: true },
        logger.reasonField('Restaurando cargos, canais e bans a partir do último backup...')
      ],
      footer: 'PingHost | Moderação - Anti-nuke'
    }).catch(() => {});

    await serverBackup.restoreSnapshot(guild, snapshot, {
      restoreBans: backupCfg.restoreBans !== false,
      cleanExtra: backupCfg.cleanExtra !== false
    });
  } finally {
    restoreLocks.delete(guild.id);
  }
}

function typeLabel(type) {
  return {
    channelDelete: 'Delecao de canais',
    roleDelete: 'Delecao de cargos',
    memberBan: 'Bans em massa',
    memberKick: 'Kicks em massa'
  }[type] || type;
}

// Quarentena: tira todos os cargos e isola em uma unica role, se configurada
async function quarantineMember(guild, member) {
  if (!member || !member.manageable) return;
  const config = settings.get(guild.id);
  const quarantineRoleId = config.quarantineRoleId;
  const currentRoles = member.roles.cache.filter((r) => r.id !== guild.id).map((r) => r.id);

  if (quarantineRoleId) {
    await member.roles.set([quarantineRoleId], '[Anti-nuke] Quarentena aplicada').catch(() => {});
  } else {
    // Sem role de quarentena: timeouts por 1 hora como fallback
    await member.timeout(3600000, '[Anti-nuke] Quarentena (timeout)').catch(() => {});
  }
  return currentRoles;
}

async function handleChannelDelete(channel, culprit) {
  if (!channel.guild) return;
  push(channel.guild.id, 'channelDelete', culprit ? culprit.id : 'unknown');
  await evaluate(channel.guild, 'channelDelete', culprit).catch(() => {});
}

async function handleRoleDelete(role, culprit) {
  if (!role.guild) return;
  push(role.guild.id, 'roleDelete', culprit ? culprit.id : 'unknown');
  await evaluate(role.guild, 'roleDelete', culprit).catch(() => {});
}

async function handleGuildBanAdd(ban) {
  push(ban.guild.id, 'memberBan', ban.user.id);
  await evaluate(ban.guild, 'memberBan', ban.user).catch(() => {});
}

async function handleMemberRemove(member) {
  // Detecta kicks em massa via audit log (quando possivel)
  if (!member.guild) return;
  push(member.guild.id, 'memberKick', member.id);
  await evaluate(member.guild, 'memberKick', member).catch(() => {});
}

module.exports = {
  handleChannelDelete,
  handleRoleDelete,
  handleGuildBanAdd,
  handleMemberRemove,
  autoRevertGuild,
  quarantineMember
};