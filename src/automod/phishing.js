// Deteccao de phishing/golpes:
// 1) Dominios conhecidos de scam (nitro giveaway, steam gift, crypto, etc.)
// 2) Padroes de texto tipicos de golpe
// 3) Detecta "disguised" links (texto parece link mas aponta para outro)

const KNOWN_SCAM_DOMAINS = [
  'nitro-giveaway.com', 'discord-nitro.top', 'discordnitro.gift',
  'steam-gifts.ru', 'steamgift.site', 'free-steamkeys.com',
  'steamcommunity.gift', 'gift-steam.ru', 'steam-gift.net',
  'steamcard.ru', 'giveawaysteam.com', 'steamkeys.gift',
  'roblox-gift.com', 'free-roblox.com', 'robux-gift.net',
  'free-nitro.ru', 'nitro-gift.ru', 'discord-nitro.gift',
  'nitro-rewards.com', 'nitro-present.com', 'nitro-bonus.com',
  'discordgifts.net', 'discord-nitro-gift.ru',
  'bitcoin-rewards.com', 'btc-bonus.net', 'free-btc.io',
  'crypto-giveaway.net', 'eth-bonus.com',
  'free-minecraft.co', 'minecraft-premium.net',
  'giftcard-generator.com', 'spotify-premium.free',
  'verify-discord.com', 'discord-verification.com', 'discord-verify.net',
  'discord-security.com', 'discord-account.com', 'discord-2fa.com',
  'discord-auth.com', 'discord-token.com', 'discord-login.com',
  'nitro-perks.com', 'perks-nitro.com'
];

// Substrings proibidas em qualquer URL (links de tracking de golpe comuns)
const SCAM_PATTERNS = [
  'free nitro', 'nitro giveaway', 'free nitro gift', 'nitro gift',
  'steam gift', 'free steam', 'steam key', 'free robux', 'free robux',
  'click here to claim', 'you won a', 'you won the', 'congratulations you won',
  'claim your prize', 'verified server', 'boost giveaway',
  'free discord nitro', 'nitro boost', 'double your', 'doubler',
  'crypto giveaway', 'bitcoin giveaway', 'eth giveaway',
  'airdrop', 'private key', 'seed phrase', 'confirm your account',
  'your account will be deleted', 'account will be terminated',
  'suspicious activity', 'login to verify', 'click to verify',
  'send me your password', 'token stealer', 'free token'
];

function extractDomains(text) {
  const urls = String(text).match(/https?:\/\/[^\s<>"']+/gi) || [];
  const bareDomains = String(text).match(/(?:^|\s)([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:\/|\.\w{2,3}\b|$)/gi) || [];
  const domains = new Set();
  for (const url of urls) {
    try {
      const u = new URL(url);
      domains.add(u.hostname.replace(/^www\./, '').toLowerCase());
    } catch {
      // url malformada
    }
  }
  for (const bare of bareDomains) {
    const clean = bare.trim().replace(/^[^a-z0-9]+/, '').toLowerCase();
    if (clean.includes('.')) domains.add(clean);
  }
  return [...domains];
}

// Detecta links disfarçados: "discord.com" escrito com caracteres parecidos
function looksDisguised(domain) {
  const normalized = domain
    .replace(/[il1|]/g, 'l')
    .replace(/0/g, 'o')
    .replace(/[5s]/g, 's')
    .replace(/3/g, 'e')
    .toLowerCase();
  const suspiciousTlds = ['.gift', '.top', '.site', '.xyz', '.ru', '.tk', '.ml', '.ga', '.cf', '.click', '.link', '.gg', '.me', '.io'];
  const looksLikeKnown = ['discord', 'steamcommunity', 'nitro', 'roblox', 'spotify', 'minecraft', 'paypal', 'giftcard'];
  return looksLikeKnown.some((k) => normalized.includes(k)) && suspiciousTlds.some((t) => domain.endsWith(t));
}

function checkMessage(text) {
  if (!text) return { matched: false };
  const lower = text.toLowerCase();
  const domains = extractDomains(text);

  // 1) dominio conhecido de scam
  for (const d of domains) {
    if (KNOWN_SCAM_DOMAINS.includes(d)) {
      return { matched: true, reason: `Dominio de golpe conhecido: \`${d}\``, domain: d };
    }
  }

  // 2) dominio disfarçado
  for (const d of domains) {
    if (looksDisguised(d)) {
      return { matched: true, reason: `Link suspeito (possivel golpe disfarçado): \`${d}\``, domain: d };
    }
  }

  // 3) padrao textual de golpe
  for (const pattern of SCAM_PATTERNS) {
    if (lower.includes(pattern)) {
      return { matched: true, reason: `Padrao de golpe detectado: "${pattern}"` };
    }
  }

  return { matched: false };
}

module.exports = { checkMessage, extractDomains, KNOWN_SCAM_DOMAINS };