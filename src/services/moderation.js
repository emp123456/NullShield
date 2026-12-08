const settings = require('./settings');
const cases = require('./cases');
const logger = require('./logger');
const logStore = require('./logStore');
const botDelete = require('./botDelete');
const { COLORS } = require('../utils/constants');

const CASE_TYPES = {
  ban: 'ban',
  unban: 'unban',
  kick: 'kick',
  timeout: 'timeout',
  warn: 'warn',
  purge: 'purge',
  lockdown: 'lockdown',
  quarantine: 'quarantine'
};

function hasModPerms(member) {
  if (!member) return false;
  const config = settings.get(member.guild.id);
  if (member.permissions.has('ManageMessages') || member.permissions.has('ModerateMembers') || member.permissions.has('Administrator')) {
    return true;
  }
  if (config.modRoleId && member.roles.cache.has(config.modRoleId)) return true;
  if (config.adminRoleId && member.roles.cache.has(config.adminRoleId)) return true;
  return false;
}

function hasAdminPerms(member) {
  if (!member) return false;
  const config = settings.get(member.guild.id);
  if (member.permissions.has('Administrator') || member.permissions.has('BanMembers')) return true;
  if (config.adminRoleId && member.roles.cache.has(config.adminRoleId)) return true;
  return false;
}

// Hierarquia: membros do staff nao podem ser punidos por cargo inferior
function canModerate(moderator, target) {
  if (!target) return true;
  if (target.user.id === moderator.user.id) return false;
  if (target.permissions.has('Administrator')) return false;
  const modRole = moderator.roles.highest;
  const targetRole = target.roles.highest;
  return modRole.position > targetRole.position || moderator.permissions.has('Administrator');
}

async function ban(client, guild, target, moderator, { reason, deleteDays = 0, durationMs = null, silent = false }) {
  const config = settings.get(guild.id);
  let duration = null;
  let timeout = null;
  if (durationMs) {
    duration = durationMs;
    timeout = setTimeout(() => unban(client, guild, target.id, null, { reason: 'Tempo de ban expirado', silent: true }).catch(() => {}), durationMs);
    timeout.unref && timeout.unref();
  }
  await guild.members.ban(target.id, { reason: reason || 'Banido por moderador', deleteMessageSeconds: deleteDays * 86400 });
  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.ban,
    userId: target.id,
    moderatorId: moderator ? moderator.id : null,
    reason,
    durationMs: duration
  });
  if (!silent) {
    await logger.modLog(client, guild, {
      title: `Caso #${record.number} - BANIMENTO`,
      color: COLORS.DANGER,
      fields: [logger.userField(target), logger.moderatorField(moderator), logger.durationField(duration), logger.reasonField(reason)],
      footer: 'PingHost | Moderação - Acao de moderacao'
    });
    await dmUser(target, `Voce foi banido de **${guild.name}**${duration ? ` por ${logger.msToHuman(duration)}` : ''}.\nMotivo: ${reason || 'Sem motivo informado'}`).catch(() => {});
  }
  logStore.add('moderation', guild, {
    action: 'ban',
    userId: target.id,
    userTag: target.tag || target.username,
    moderatorId: moderator ? moderator.id : null,
    reason,
    caseNumber: record.number,
    durationMs: duration
  });
  return record;
}

async function unban(client, guild, userId, moderator, { reason, silent = false }) {
  await guild.bans.remove(userId, reason || 'Removido por moderador');
  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.unban,
    userId,
    moderatorId: moderator ? moderator.id : null,
    reason: reason || 'Banimento revertido'
  });
  if (!silent) {
    await logger.modLog(client, guild, {
      title: `Caso #${record.number} - UNBAN`,
      color: COLORS.SUCCESS,
      fields: [{ name: 'Usuario', value: `<@${userId}> (\`${userId}\`)`, inline: true }, logger.moderatorField(moderator), logger.reasonField(reason)]
    });
  }
  logStore.add('moderation', guild, {
    action: 'unban',
    userId,
    moderatorId: moderator ? moderator.id : null,
    reason,
    caseNumber: record.number
  });
  return record;
}

async function kick(client, guild, target, moderator, { reason, silent = false }) {
  await target.kick(reason || 'Expulso por moderador');
  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.kick,
    userId: target.id,
    moderatorId: moderator ? moderator.id : null,
    reason
  });
  if (!silent) {
    await logger.modLog(client, guild, {
      title: `Caso #${record.number} - EXPULSAO`,
      color: COLORS.WARN,
      fields: [logger.userField(target), logger.moderatorField(moderator), logger.reasonField(reason)],
      footer: 'PingHost | Moderação - Acao de moderacao'
    });
    await dmUser(target, `Voce foi expulso de **${guild.name}**.\nMotivo: ${reason || 'Sem motivo informado'}`).catch(() => {});
  }
  logStore.add('moderation', guild, {
    action: 'kick',
    userId: target.id,
    userTag: target.user ? target.user.tag : target.id,
    moderatorId: moderator ? moderator.id : null,
    reason,
    caseNumber: record.number
  });
  return record;
}

async function timeout(client, guild, target, moderator, { reason, durationMs = 600000, silent = false }) {
  await target.timeout(durationMs, reason || 'Timeout por moderador');
  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.timeout,
    userId: target.id,
    moderatorId: moderator ? moderator.id : null,
    reason,
    durationMs
  });
  if (!silent) {
    await logger.modLog(client, guild, {
      title: `Caso #${record.number} - TIMEOUT`,
      color: COLORS.MUTE,
      fields: [logger.userField(target), logger.moderatorField(moderator), logger.durationField(durationMs), logger.reasonField(reason)],
      footer: 'PingHost | Moderação - Acao de moderacao'
    });
    await dmUser(target, `Voce recebeu timeout em **${guild.name}** por ${logger.msToHuman(durationMs)}.\nMotivo: ${reason || 'Sem motivo informado'}`).catch(() => {});
  }
  logStore.add('moderation', guild, {
    action: 'timeout',
    userId: target.id,
    userTag: target.user ? target.user.tag : target.id,
    moderatorId: moderator ? moderator.id : null,
    reason,
    caseNumber: record.number,
    durationMs
  });
  return record;
}

async function warn(client, guild, target, moderator, { reason, silent = false }) {
  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.warn,
    userId: target.id,
    moderatorId: moderator ? moderator.id : null,
    reason
  });
  const strikes = cases.countActiveStrikes(guild.id, target.id);
  if (!silent) {
    await logger.modLog(client, guild, {
      title: `Caso #${record.number} - ADVERTENCIA`,
      color: COLORS.WARN,
      fields: [logger.userField(target), logger.moderatorField(moderator), { name: 'Strikes totais', value: String(strikes), inline: true }, logger.reasonField(reason)],
      footer: 'PingHost | Moderação - Sistema de strikes'
    });
    await dmUser(target, `Voce recebeu uma advertencia em **${guild.name}**.\nMotivo: ${reason || 'Sem motivo informado'}\nStrikes: ${strikes}`).catch(() => {});
  }
  logStore.add('moderation', guild, {
    action: 'warn',
    userId: target.id,
    userTag: target.user ? target.user.tag : target.id,
    moderatorId: moderator ? moderator.id : null,
    reason,
    caseNumber: record.number,
    strikes
  });
  await checkStrikeEscalation(client, guild, target, moderator, strikes, reason);
  return record;
}

// Escalonamento automatico: ao atingir o limite de strikes, a acao acontece sozinha
async function checkStrikeEscalation(client, guild, target, moderator, strikes, reason) {
  if (!target || !target.manageable || target.permissions.has('Administrator')) return;
  const config = settings.get(guild.id);
  const s = config.strikes;
  const ctx = { reason: `Limite de strikes atingido (${strikes}): ${reason || ''}`.trim(), silent: true };

  if (strikes >= s.banAt) {
    await ban(client, guild, target, moderator, ctx).catch(() => {});
  } else if (strikes >= s.kickAt) {
    await kick(client, guild, target, moderator, ctx).catch(() => {});
  } else if (strikes >= s.timeoutAt) {
    await timeout(client, guild, target, moderator, { ...ctx, durationMs: s.timeoutDurationMs }).catch(() => {});
  }
}

const OLD_MS = 14 * 86400000; // bulkDelete so funciona em mensagens < 14 dias

async function purge(client, guild, channel, moderator, { amount = 10, user = null, contains = null, bots = false }) {
  const fetched = await channel.messages.fetch({ limit: Math.min(amount, 100) });
  let filtered = [...fetched.values()];
  if (user) filtered = filtered.filter((m) => m.author.id === user.id);
  if (contains) {
    const term = contains.toLowerCase();
    filtered = filtered.filter((m) => m.content && m.content.toLowerCase().includes(term));
  }
  if (bots) filtered = filtered.filter((m) => m.author.bot);

  // 1) Mensagens "recentes" (menos de 14 dias): apagavel em lote
  const bulkable = filtered.filter((m) => m.bulkDeletable);
  // 2) Mensagens antigas (mais de 14 dias): so apagam uma a uma
  const oldOnes = filtered.filter((m) => !m.bulkDeletable && m.deletable);

  // Marca como deletadas pelo bot para nao gerar log de "mensagem deletada"
  botDelete.mark(bulkable.map((m) => m.id));
  botDelete.mark(oldOnes.map((m) => m.id));

  let bulkDeleted = 0;
  if (bulkable.length > 0) {
    try {
      const results = await channel.bulkDelete(bulkable, true);
      bulkDeleted = results ? results.size : bulkable.length;
    } catch {
      bulkDeleted = 0; // bulk falhou -> tenta individual abaixo
    }
  }

  // Se o lote falhou ou sobrou algo, tenta individual (respeitando rate limit)
  const remaining = bulkDeleted < bulkable.length ? bulkable : [];
  let individuallyDeleted = 0;
  for (const m of [...oldOnes, ...remaining]) {
    try {
      await m.delete();
      individuallyDeleted++;
    } catch {
      // mensagem ja deletada por outro ou sem permissao
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  const total = bulkDeleted + individuallyDeleted;
  const skipped = filtered.length - total;

  const record = cases.createCase(guild.id, {
    type: CASE_TYPES.purge,
    userId: null,
    moderatorId: moderator.id,
    reason: `Purge de ${total} mensagens em #${channel.name}${skipped > 0 ? ` (${skipped} ignoradas)` : ''}`
  });
  await logger.modLog(client, guild, {
    title: `Caso #${record.number} - LIMPEZA DE MENSAGENS`,
    color: COLORS.INFO,
    fields: [
      { name: 'Quantidade', value: `${total}${skipped > 0 ? ` (${skipped} nao apagadas)` : ''}`, inline: true },
      { name: 'Canal', value: `${channel}`, inline: true },
      logger.moderatorField(moderator),
      user ? { name: 'Filtro', value: `usuario <@${user.id}>`, inline: true } : null,
      contains ? { name: 'Filtro', value: `contem "${contains}"`, inline: true } : null,
      logger.reasonField(record.reason)
    ]
  });
  return { total, skipped };
}

async function dmUser(user, content) {
  if (!user) return;
  try {
    const dm = await user.createDM();
    await dm.send({ content });
  } catch {
    // ignora (usuario com DMs fechados)
  }
}

async function timeoutMember(client, guild, target, moderator, { reason, durationMs, silent }) {
  return timeout(client, guild, target, moderator, { reason, durationMs, silent });
}

module.exports = {
  ban,
  unban,
  kick,
  timeout,
  warn,
  purge,
  dmUser,
  timeoutMember,
  hasModPerms,
  hasAdminPerms,
  canModerate,
  CASE_TYPES
};