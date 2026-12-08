const { EmbedBuilder, ChannelType } = require('discord.js');
const settings = require('./settings');
const { COLORS, msToHuman, timeAgo, truncate } = require('../utils/constants');

// Cache de mensagens de log enviadas pelo bot, para reposicao automatica
// caso alguem tente apagar os logs (protecao contra adulteracao).
const logCache = new Map(); // messageId -> { guildId, content, embeds, timestamp }
const LOG_CACHE_TTL = 48 * 3600000;

async function sendToChannel(client, channelId, content) {
  if (!channelId) return null;
  try {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel) return null;
    if (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement) {
      const msg = await channel.send(content);
      cacheLogMessage(msg, channel.guild ? channel.guild.id : null);
      return msg;
    }
  } catch {
    return null;
  }
  return null;
}

// Guarda no cache para permitir reposicao se for apagada
function cacheLogMessage(message, guildId) {
  if (!message || !message.id || message.author.id !== message.client.user.id) return;
  const embeds = message.embeds.map((e) => e.toJSON());
  if (message.content || embeds.length > 0) {
    logCache.set(message.id, {
      guildId,
      content: message.content || null,
      embeds,
      timestamp: Date.now()
    });
    setTimeout(() => logCache.delete(message.id), LOG_CACHE_TTL).unref();
  }
}

function getCachedLog(messageId) {
  return logCache.get(messageId);
}

function removeCachedLog(messageId) {
  logCache.delete(messageId);
}

async function modLog(client, guild, { title, color = COLORS.INFO, fields = [], description, footer }) {
  const config = settings.get(guild.id);
  if (!config.modLogChannelId && !config.logChannelId) return null;
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setTimestamp();
  if (description) embed.setDescription(description);
  for (const f of fields) {
    if (f.value !== undefined && f.value !== null && f.value !== '') {
      embed.addFields({ name: f.name, value: truncate(String(f.value), 1024), inline: f.inline !== false });
    }
  }
  if (footer) embed.setFooter({ text: footer });
  return sendToChannel(client, config.modLogChannelId || config.logChannelId, { embeds: [embed] });
}

async function eventLog(client, guild, embed) {
  const config = settings.get(guild.id);
  if (!config.logChannelId) return null;
  return sendToChannel(client, config.logChannelId, { embeds: [embed] });
}

function userField(user, label = 'Usuario') {
  return {
    name: label,
    value: user ? `${user} (\`${user.id}\`)` : 'Desconhecido',
    inline: true
  };
}

function moderatorField(moderator) {
  return moderator
    ? { name: 'Moderador', value: `${moderator} (\`${moderator.id}\`)`, inline: true }
    : { name: 'Moderador', value: 'Automatico (bot)', inline: true };
}

function durationField(ms) {
  return ms ? { name: 'Duracao', value: msToHuman(ms), inline: true } : null;
}

function reasonField(reason) {
  return { name: 'Motivo', value: reason || 'Sem motivo informado', inline: false };
}

function timeField(timestamp) {
  return { name: 'Quando', value: `<t:${Math.floor(timestamp / 1000)}:F>`, inline: true };
}

module.exports = {
  modLog,
  eventLog,
  sendToChannel,
  userField,
  moderatorField,
  durationField,
  reasonField,
  timeField,
  getCachedLog,
  removeCachedLog,
  COLORS,
  msToHuman,
  timeAgo
};