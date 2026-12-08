// Anti-raid: detecta entrada em massa e age automaticamente (lockdown/quarentena).
// Anti-sensibilidade: usa janela de tempo e limite configuraveis por guild.
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const moderation = require('../services/moderation');
const { COLORS } = require('../utils/constants');

const joinBuffer = new Map(); // guildId -> array de timestamps
let raidModeGuilds = new Set(); // guilds em modo raid (bloqueio temporario)

function getJoins(guildId) {
  return joinBuffer.get(guildId) || [];
}

async function handleMemberAdd(member) {
  const guild = member.guild;
  const config = settings.get(guild.id);
  const antiRaid = config.security && config.security.antiRaid;
  if (!antiRaid || antiRaid.enabled === false) return;

  const now = Date.now();
  const windowMs = (antiRaid.windowSec || 10) * 1000;
  const joins = [...getJoins(guild.id).filter((t) => now - t < windowMs), now];
  joinBuffer.set(guild.id, joins);

  // Gate de conta nova
  const newAcc = config.automod && config.automod.newAccount;
  if (newAcc && newAcc.enabled) {
    const accountAgeMs = now - (member.user.createdAt ? member.user.createdAt.getTime() : now);
    const maxAgeMs = (newAcc.maxAgeDays || 7) * 86400000;
    if (accountAgeMs < maxAgeMs) {
      const action = newAcc.action || 'timeout';
      if (action === 'kick' && member.kickable) {
        await member.kick(`[Automod] Conta nova demais (<${newAcc.maxAgeDays}d)`).catch(() => {});
        await logger.modLog(member.client, guild, {
          title: 'CONTA NOVA DETECTADA',
          color: COLORS.WARN,
          fields: [logger.userField(member), { name: 'Idade da conta', value: `${Math.floor(accountAgeMs / 86400000)} dias`, inline: true }, logger.reasonField('Conta criada ha menos de ' + newAcc.maxAgeDays + ' dias')],
          footer: 'PingHost | Moderação - Automod'
        });
        return;
      }
      if (action === 'timeout' && member.manageable) {
        await member.timeout(newAcc.durationMs || 3600000, '[Automod] Conta muito nova').catch(() => {});
      }
    }
  }

  if (joins.length < (antiRaid.joins || 10)) return;

  // RAIDS DETECTADA
  raidModeGuilds.add(guild.id);
  const action = antiRaid.action || 'lockdown';

  logStore.add('raid', guild, {
    joins: joins.length,
    windowSec: antiRaid.windowSec,
    action
  });

  if (action === 'lockdown') {
    await enableLockdown(guild, {
      reason: 'Anti-raid: entrada em massa detectada',
      durationMs: antiRaid.lockdownMs || 300000
    });
  } else if (action === 'quarantine') {
    // Quarentena dos membros que entraram na janela
    const recent = joins.length;
    await logger.modLog(member.client, guild, {
      title: 'MODO RAID - QUARENTENA',
      color: COLORS.RAID,
      fields: [
        { name: 'Entradas', value: String(recent), inline: true },
        { name: 'Janela', value: `${antiRaid.windowSec}s`, inline: true },
        logger.reasonField('Entrada em massa detectada pelo anti-raid')
      ],
      footer: 'PingHost | Moderação - Anti-raid'
    });
  } else {
    await logger.modLog(member.client, guild, {
      title: 'POSSIVEL RAID DETECTADO',
      color: COLORS.RAID,
      fields: [
        { name: 'Entradas', value: String(joins.length), inline: true },
        { name: 'Janela', value: `${antiRaid.windowSec}s`, inline: true },
        { name: 'Limite', value: String(antiRaid.joins), inline: true },
        logger.reasonField('Acao configurada como "apenas registrar". Nenhuma punicao aplicada.')
      ],
      footer: 'PingHost | Moderação - Anti-raid'
    });
  }

  // Auto-libera modo raid apos o tempo
  setTimeout(() => {
    raidModeGuilds.delete(guild.id);
    if (action === 'lockdown') disableLockdown(guild, { silent: true }).catch(() => {});
  }, antiRaid.lockdownMs || 300000).unref();
}

async function enableLockdown(guild, { reason = 'Lockdown ativado', durationMs = 300000 } = {}) {
  const saved = lockdownState.get(guild.id) || [];
  const result = [];
  for (const channel of guild.channels.cache.values()) {
    if (!channel.permissionsFor(guild.roles.everyone)) continue;
    const perms = channel.permissionOverwrites.cache.get(guild.roles.everyone.id);
    const hadSend = perms ? perms.allow.has('SendMessages') : true;
    const hadSpeak = perms ? perms.allow.has('Speak') : true;
    if (hadSend || hadSpeak) {
      saved.push({ id: channel.id, hadSend, hadSpeak });
      await channel.permissionOverwrites
        .edit(guild.roles.everyone, { SendMessages: false, Speak: false })
        .catch(() => {});
      result.push(channel);
    }
  }
  lockdownState.set(guild.id, saved);
  return result;
}

async function disableLockdown(guild, { silent = false } = {}) {
  const saved = lockdownState.get(guild.id) || [];
  for (const entry of saved) {
    const channel = guild.channels.cache.get(entry.id);
    if (!channel) continue;
    await channel.permissionOverwrites
      .edit(guild.roles.everyone, {
        SendMessages: entry.hadSend ? null : false,
        Speak: entry.hadSpeak ? null : false
      })
      .catch(() => {});
  }
  lockdownState.delete(guild.id);
  return saved.length;
}

// Limpeza periodica do buffer de entradas
setInterval(() => {
  const cutoff = Date.now() - 60000;
  for (const [guildId, arr] of joinBuffer) {
    const filtered = arr.filter((t) => t > cutoff);
    if (filtered.length === 0) joinBuffer.delete(guildId);
    else joinBuffer.set(guildId, filtered);
  }
}, 60000).unref();

// Estado compartilhado de lockdown (usado pelos comandos tambem)
const lockdownState = new Map();

function isInRaidMode(guildId) {
  return raidModeGuilds.has(guildId);
}

function isLockedDown(guildId) {
  return lockdownState.has(guildId);
}

module.exports = {
  handleMemberAdd,
  enableLockdown,
  disableLockdown,
  isInRaidMode,
  isLockedDown,
  lockdownState,
  raidModeGuilds
};