// Pipeline do automod: roda todos os filtros habilitados sobre cada mensagem.
// Principio anti-sensibilidade:
//  - Uma mensagem so recebe UMA acao (primeiro filtro que bater).
//  - Cargos de staff e quem tem permissao de moderacao sao isentos.
//  - Cooldown por usuario evita punicoes em cascata (nao acumular strikes a cada mensagem).
const settings = require('../services/settings');
const moderation = require('../services/moderation');
const logStore = require('../services/logStore');
const botDelete = require('../services/botDelete');
const filters = require('./filters');
const { COLORS } = require('../utils/constants');

const punishmentCooldown = new Map(); // userId -> timestamp do ultimo timeout/kick/ban via automod

const FILTERS = [
  ['phishing', filters.checkPhishing],
  ['spam', filters.checkSpam],
  ['mentions', filters.checkMentions],
  ['links', filters.checkLinks],
  ['invites', filters.checkInvites],
  ['profanity', filters.checkProfanity],
  ['caps', filters.checkCaps],
  ['zalgo', filters.checkZalgo],
  ['emojiSpam', filters.checkEmojiSpam],
  ['attachments', filters.checkAttachments]
];

async function handleMessage(message) {
  if (message.author.bot) return;
  if (!message.guild || message.guild.id === null) return;
  if (message.member && message.member.permissions.has('Administrator')) return;

  const config = settings.get(message.guild.id);
  if (!config.automod || config.automod.enabled === false) return;
  if (filters.isExempt(message, config)) return;

  for (const [name, check] of FILTERS) {
    const cfg = config.automod[name];
    if (!cfg || cfg.enabled === false) continue;

    const result = check(message, cfg);
    if (!result || !result.matched) continue;

    await applyPunishment(message, name, cfg, result.reason);
    return; // uma acao por mensagem
  }
}

async function applyPunishment(message, filterName, cfg, reason) {
  const guild = message.guild;
  const member = message.member;
  const now = Date.now();

  // Cooldown de punicoes severas para nao enxugar repetidamente o mesmo usuario
  const lastSevere = punishmentCooldown.get(member.id) || 0;
  if (['timeout', 'kick', 'ban'].includes(cfg.action) && now - lastSevere < 60000) {
    botDelete.markOne(message.id);
    if (message.deletable) await message.delete().catch(() => {});
    return;
  }

  let action = cfg.action || 'delete';
  if (action === 'none') {
    await logHit(message, filterName, reason, null);
    return;
  }

  try {
    botDelete.markOne(message.id);
    if (message.deletable) await message.delete().catch(() => {});

    switch (action) {
      case 'warn': {
        await moderation.warn(null, guild, member, null, { reason: `[Automod] ${reason}`, silent: true });
        await logHit(message, filterName, reason, 'warn');
        break;
      }
      case 'timeout': {
        if (member.manageable) {
          await member.timeout(cfg.durationMs || 600000, `[Automod] ${reason}`);
          punishmentCooldown.set(member.id, now);
        }
        await logHit(message, filterName, reason, 'timeout');
        break;
      }
      case 'kick': {
        if (member.manageable && member.kickable) {
          await member.kick(`[Automod] ${reason}`);
          punishmentCooldown.set(member.id, now);
        }
        await logHit(message, filterName, reason, 'kick');
        break;
      }
      case 'ban': {
        if (member.manageable && member.bannable) {
          await member.ban({ reason: `[Automod] ${reason}` });
          punishmentCooldown.set(member.id, now);
        }
        await logHit(message, filterName, reason, 'ban');
        break;
      }
      default: {
        await logHit(message, filterName, reason, 'delete');
      }
    }
  } catch (err) {
    // Falha de permissao do bot - apenas loga
    await logHit(message, filterName, reason, null).catch(() => {});
  }
}

async function logHit(message, filterName, reason, action) {
  const config = settings.get(message.guild.id);
  const channel = config.modLogChannelId || config.logChannelId;
  if (!channel) return;

  const { EmbedBuilder } = require('discord.js');
  const e = new EmbedBuilder()
    .setColor(action ? COLORS.WARN : COLORS.INFO)
    .setTitle(`AUTOMOD - ${filterName.toUpperCase()}${action ? ` (${action})` : ''}`)
    .setDescription(`**Usuario:** ${message.author} (\`${message.author.id}\`)\n**Canal:** ${message.channel}\n**Motivo:** ${reason}`)
    .addFields(
      { name: 'Conteudo', value: (message.content || '*sem texto*').slice(0, 1000) || '*sem texto*', inline: false },
      { name: 'Quando', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
    )
    .setTimestamp();

  const { sendToChannel } = require('../services/logger');
  await sendToChannel(message.client, channel, { embeds: [e] });

  logStore.add('automodHit', message.guild, {
    filter: filterName,
    action: action || 'log_only',
    reason,
    authorId: message.author.id,
    authorTag: message.author.tag,
    channelName: message.channel.name
  });
}

// Purga periodica do historico de spam em memoria
setInterval(() => {
  const cutoff = Date.now() - 60000;
  for (const [id, arr] of filters.messageHistory) {
    const filtered = arr.filter((h) => h.time > cutoff);
    if (filtered.length === 0) filters.messageHistory.delete(id);
    else filters.messageHistory.set(id, filtered);
  }
  for (const [id, ts] of punishmentCooldown) {
    if (Date.now() - ts > 120000) punishmentCooldown.delete(id);
  }
}, 60000).unref();

module.exports = { handleMessage, applyPunishment };