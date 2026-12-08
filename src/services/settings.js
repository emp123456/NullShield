const defaults = require('../../config/defaults');
const { readGuild, writeGuild, deepMerge } = require('../utils/store');

const cache = new Map();

function normalizeSensitivity(config) {
  // 'low' e 'high' ajustam os limites mais importantes sem quebrar o default.
  const sens = process.env.SENSITIVITY || 'medium';
  if (sens === 'low') {
    config.automod.spam.maxMessages = 10;
    config.automod.mentions.maxMentions = 10;
    config.automod.caps.maxCapsPercent = 80;
    config.automod.emojiSpam.maxEmojis = 20;
    config.security.antiRaid.joins = 15;
    config.security.antiRaid.windowSec = 15;
    config.security.antiNuke.channelDeletes = 5;
    config.security.antiNuke.roleDeletes = 5;
    config.security.antiNuke.memberBans = 5;
  } else if (sens === 'high') {
    config.automod.spam.maxMessages = 4;
    config.automod.mentions.maxMentions = 4;
    config.security.antiRaid.joins = 6;
    config.security.antiRaid.windowSec = 8;
    config.security.antiNuke.channelDeletes = 2;
    config.security.antiNuke.roleDeletes = 2;
    config.security.antiNuke.memberBans = 2;
  }
  return config;
}

function get(guildId) {
  if (cache.has(guildId)) return cache.get(guildId);
  const stored = readGuild(guildId) || {};
  const config = normalizeSensitivity(deepMerge(defaults, stored));
  cache.set(guildId, config);
  return config;
}

function save(guildId, config) {
  cache.set(guildId, config);
  writeGuild(guildId, config);
}

// Atualiza um trecho especifico via caminho com pontos, ex: "automod.spam.maxMessages"
function set(guildId, path, value) {
  const config = get(guildId);
  const keys = path.split('.');
  let node = config;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!node[keys[i]] || typeof node[keys[i]] !== 'object') node[keys[i]] = {};
    node = node[keys[i]];
  }
  node[keys[keys.length - 1]] = value;
  save(guildId, config);
  return config;
}

function reset(guildId) {
  cache.delete(guildId);
  const config = normalizeSensitivity(deepMerge(defaults, {}));
  save(guildId, config);
  return config;
}

function invalidate(guildId) {
  cache.delete(guildId);
}

module.exports = { get, save, set, reset, invalidate, defaults };