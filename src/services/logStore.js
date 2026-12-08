// Log de eventos em memoria (para o dashboard e debug).
// Mantem um anel de eventos recentes de todos os tipos.
const events = [];
const MAX = 500;

function add(type, guild, data) {
  const entry = {
    type,
    time: Date.now(),
    guildId: guild ? guild.id : null,
    guildName: guild ? guild.name : null,
    ...data
  };
  events.push(entry);
  if (events.length > MAX) events.shift();
  return entry;
}

function recent({ limit = 100, type = null, guildId = null } = {}) {
  let filtered = events;
  if (type) filtered = filtered.filter((e) => e.type === type);
  if (guildId) filtered = filtered.filter((e) => e.guildId === guildId);
  return filtered.slice(-limit).reverse();
}

function clear() {
  events.length = 0;
}

module.exports = { add, recent, clear };