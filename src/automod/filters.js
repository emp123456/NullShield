// Filtros de conteudo de mensagens.
// Cada filtro recebe (message, config do filtro) e retorna { matched, reason } ou null.

const phishing = require('./phishing');

const PROFANITY_DEFAULTS = [
  'porra', 'caralho', 'puta', 'vadia', 'arrombado', 'fdp', 'filho da puta',
  'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'nigger', 'nigga', 'faggot',
  'retard', 'bastard', 'whore', 'slut', 'pussy', 'dickhead', 'motherfucker'
];

const ZALGO_REGEX = /[\u0300-\u036f\u0483-\u0489\u1ab0-\u1aff\u20d0-\u20ff\u300a-\u300f]/g;
const URL_REGEX = /https?:\/\/[^\s<>"']+|(?:^|\s)(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi;
const INVITE_REGEX = /(?:discord\.(?:gg|io|me|li)|discordapp\.com\/invite)\/[a-zA-Z0-9-_]+/gi;
const EMOJI_REGEX = /<a?:\w+:\d{17,20}>/g;
const UNICODE_EMOJI_REGEX = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu;

function unique(arr) {
  return [...new Set(arr)];
}

// ----- Spam: muitas msgs rapidas + msgs duplicadas -----
const messageHistory = new Map(); // userId -> array de {content, time, channelId}

function checkSpam(message, cfg) {
  const now = Date.now();
  const windowMs = (cfg.windowSec || 10) * 1000;
  const history = messageHistory.get(message.author.id) || [];
  const recent = history.filter((h) => now - h.time < windowMs);
  recent.push({ content: (message.content || '').toLowerCase(), time: now, channelId: message.channel.id });

  const tooFast = recent.length >= (cfg.maxMessages || 6);

  const sameChannelRecent = recent.filter((h) => h.channelId === message.channel.id);
  const identicalCount = sameChannelRecent.filter((h) => h.content && h.content === (message.content || '').toLowerCase()).length;
  const duplicated = identicalCount >= (cfg.duplicateThreshold || 3);

  if (tooFast || duplicated) {
    messageHistory.set(message.author.id, recent.filter((h) => now - h.time < windowMs * 2));
    return {
      matched: true,
      reason: tooFast && duplicated
        ? `Enviou ${recent.length} mensagens em ${cfg.windowSec}s com duplicatas`
        : tooFast
          ? `Enviou ${recent.length} mensagens em ${cfg.windowSec}s (limite ${cfg.maxMessages})`
          : `Enviou ${identicalCount} mensagens identicas seguidas`
    };
  }
  messageHistory.set(message.author.id, recent.filter((h) => now - h.time < windowMs * 2));
  return null;
}

// ----- Mencao excessiva -----
function checkMentions(message, cfg) {
  const mentionCount = message.mentions.members.size + message.mentions.roles.size + message.mentions.everyone;
  if (mentionCount >= (cfg.maxMentions || 6)) {
    return { matched: true, reason: `Mencionou ${mentionCount} membros/cargos em uma mensagem (limite ${cfg.maxMentions})` };
  }
  return null;
}

// ----- Links (dominios bloqueados) -----
function checkLinks(message, cfg) {
  const content = message.content || '';
  const matches = content.match(URL_REGEX) || [];
  if (matches.length === 0) return null;
  if (cfg.allowAll) return null;

  const domains = unique(phishing.extractDomains(content));
  const allow = (cfg.allowedDomains || []).map((d) => d.toLowerCase().replace(/^www\./, ''));
  const block = (cfg.blockedDomains || []).map((d) => d.toLowerCase().replace(/^www\./, ''));

  for (const d of domains) {
    if (allow.includes(d)) continue;
    if (block.includes(d)) {
      return { matched: true, reason: `Dominio bloqueado pela configuracao: \`${d}\`` };
    }
  }
  return null;
}

// ----- Convites do Discord -----
function checkInvites(message, cfg) {
  const content = message.content || '';
  const invites = content.match(INVITE_REGEX);
  if (!invites) return null;
  if (cfg.allowOwnInvites) {
    const guildInvites = message.guild.invites.cache.map((i) => i.code);
    const foreign = invites.filter((i) => !guildInvites.some((code) => i.includes(code)));
    if (foreign.length === 0) return null;
    return { matched: true, reason: 'Convite para outro servidor' };
  }
  return { matched: true, reason: 'Convite do Discord nao permitido' };
}

// ----- Palavroes -----
function checkProfanity(message, cfg) {
  const content = (message.content || '').toLowerCase();
  if (!content) return null;
  const words = unique([...(cfg.words || []), ...PROFANITY_DEFAULTS].map((w) => w.toLowerCase()));
  const matchedWords = words.filter((w) => {
    if (w.length < 3) return false;
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${esc}\\b`, 'i').test(content);
  });
  if (matchedWords.length > 0) {
    return { matched: true, reason: `Linguagem inadequada (${matchedWords.slice(0, 3).map((w) => `"${w}"`).join(', ')})` };
  }
  return null;
}

// ----- LETRAS MAIUSCULAS -----
function checkCaps(message, cfg) {
  const content = message.content || '';
  if (content.length < (cfg.minLength || 10)) return null;
  const letters = content.replace(/[^a-zA-Zà-ÿÀ-Ÿ]/g, '');
  if (letters.length < 5) return null;
  const upper = letters.replace(/[^A-ZÀ-Ü]/g, '').length;
  const percent = (upper / letters.length) * 100;
  if (percent >= (cfg.maxCapsPercent || 70)) {
    return { matched: true, reason: `${percent.toFixed(0)}% das letras em maiusculas (limite ${cfg.maxCapsPercent}%)` };
  }
  return null;
}

// ----- Zalgo / texto malicioso -----
function checkZalgo(message) {
  const content = message.content || '';
  const matches = content.match(ZALGO_REGEX);
  if (matches && matches.length >= 10) {
    return { matched: true, reason: `Texto corrompido (zalgo) com ${matches.length} caracteres de combinacao` };
  }
  return null;
}

// ----- Spam de emoji -----
function checkEmojiSpam(message, cfg) {
  const content = message.content || '';
  const custom = (content.match(EMOJI_REGEX) || []).length;
  const unicode = (content.match(UNICODE_EMOJI_REGEX) || []).length;
  const total = custom + unicode;
  if (total >= (cfg.maxEmojis || 12)) {
    return { matched: true, reason: `${total} emojis em uma mensagem (limite ${cfg.maxEmojis})` };
  }
  return null;
}

// ----- Anexos bloqueados por extensao/tamanho -----
function checkAttachments(message, cfg) {
  if (!message.attachments || message.attachments.size === 0) return null;
  const blockedExt = (cfg.blockedExtensions || []).map((e) => e.toLowerCase());
  const maxBytes = (cfg.maxSizeMb || 25) * 1024 * 1024;
  for (const att of message.attachments.values()) {
    const ext = (att.name || '').split('.').pop().toLowerCase();
    if (blockedExt.includes(`.${ext}`)) {
      return { matched: true, reason: `Extensao de arquivo bloqueada: \`.${ext}\`` };
    }
    if (att.size > maxBytes) {
      return { matched: true, reason: `Arquivo acima de ${cfg.maxSizeMb}MB` };
    }
  }
  return null;
}

// ----- Phishing / scam -----
function checkPhishing(message) {
  const result = phishing.checkMessage(message.content || '');
  if (result.matched) return result;
  return null;
}

// ----- Checks que exigem contexto (usuario, canais) -----
function isExempt(message, guildConfig) {
  if (message.member) {
    const exemptRoles = [guildConfig.adminRoleId].filter(Boolean);
    if (message.member.roles.cache.some((r) => exemptRoles.includes(r.id))) return true;
    if (message.member.permissions.has('Administrator')) return true;
  }
  return false;
}

module.exports = {
  checkSpam,
  checkMentions,
  checkLinks,
  checkInvites,
  checkProfanity,
  checkCaps,
  checkZalgo,
  checkEmojiSpam,
  checkAttachments,
  checkPhishing,
  isExempt,
  messageHistory,
  PROFANITY_DEFAULTS
};