const { Colors } = require('discord.js');

const COLORS = {
  INFO: Colors.Blurple,
  SUCCESS: Colors.Green,
  WARN: Colors.Orange,
  DANGER: Colors.Red,
  MUTE: Colors.Grey,
  RAID: Colors.DarkRed,
  CASE: Colors.Aqua
};

const ACTIONS = ['delete', 'warn', 'timeout', 'kick', 'ban', 'none'];

const ACTION_LABELS = {
  delete: 'deletar mensagem',
  warn: 'advertir',
  timeout: 'timeout',
  kick: 'expulsar',
  ban: 'banir',
  none: 'apenas registrar',
  lockdown: 'lockdown'
};

// Parsing de duracao: "10s", "5m", "2h", "3d", "1w" => ms
const DURATION_UNITS = { s: 1000, m: 60000, h: 3600000, d: 86400000, w: 604800000 };

function parseDuration(input) {
  if (!input) return null;
  if (/^\d+$/.test(input)) return parseInt(input, 10) * 60000; // default minutos
  const m = String(input).toLowerCase().match(/^(\d+)(s|m|h|d|w)$/);
  if (!m) return null;
  return parseInt(m[1], 10) * (DURATION_UNITS[m[2]] || 60000);
}

function formatDuration(ms) {
  if (!ms || ms <= 0) return 'permanente';
  const units = [
    [604800000, 'semana'],
    [86400000, 'dia'],
    [3600000, 'hora'],
    [60000, 'min'],
    [1000, 's']
  ];
  const parts = [];
  for (const [size, label] of units) {
    if (ms >= size) {
      const qty = Math.floor(ms / size);
      parts.push(`${qty} ${label}${qty > 1 ? 's' : ''}`);
      ms -= qty * size;
    }
  }
  return parts.join(', ') || '0s';
}

function msToHuman(ms) {
  return formatDuration(ms);
}

function timeAgo(timestamp) {
  const diff = Date.now() - timestamp;
  if (diff < 60000) return 'agora mesmo';
  return formatDuration(diff) + ' atras';
}

function truncate(str, max = 1000) {
  if (!str) return '';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

module.exports = {
  COLORS,
  ACTIONS,
  ACTION_LABELS,
  parseDuration,
  formatDuration,
  msToHuman,
  timeAgo,
  truncate
};