// PingHost | Moderação - Configuracao padrao
// Valores por guild sao armazenados em data/guilds/<guildId>.json
// e mesclados sobre estes defaults.

module.exports = {
  // IDs de canais (opcional)
  logChannelId: null,       // canal de logs de mensagens/eventos
  modLogChannelId: null,    // canal de logs de acoes de moderacao
  autoDeleteChannelId: null, // canal onde TODA mensagem e apagada automaticamente (silencioso)

  // IDs de cargos (opcional)
  modRoleId: null,          // cargo de moderador (acesso aos comandos)
  adminRoleId: null,        // cargo de administrador
  verifiedRoleId: null,     // cargo entregue apos verificacao
  quarantineRoleId: null,   // cargo de quarentena

  // Verificacao de novos membros
  verification: {
    enabled: false,         // exigir verificacao (botao) para novos membros
    message: 'Clique no botao abaixo para confirmar que leu as regras e obter acesso ao servidor.',
    roleGranted: true       // entregar verifiedRoleId apos verificar
  },

  // -------- AUTOMOD (filtros de mensagem) --------
  // Principio: automatizado mas nao sensivel. Cada filtro tem limite alto
  // o suficiente para nunca punir membros normais, e acoes escalam devagar.
  automod: {
    enabled: true,

    spam: {
      enabled: true,
      maxMessages: 6,        // msgs dentro da janela
      windowSec: 10,         // janela de tempo
      duplicateThreshold: 3, // msgs identicas consecutivas
      action: 'timeout',     // delete | warn | timeout | kick
      durationMs: 600000,    // 10 min de timeout
      strikes: 1
    },

    mentions: {
      enabled: true,
      maxMentions: 6,        // pings por mensagem
      action: 'delete',
      strikes: 1
    },

    links: {
      enabled: true,
      blockedDomains: [],    // lista extra de dominios proibidos
      allowedDomains: [],    // dominios sempre permitidos (whitelist)
      allowAll: false,       // se true, nenhum link e bloqueado
      action: 'delete',
      strikes: 1
    },

    invites: {
      enabled: true,         // bloqueia convites de outros servidores
      allowOwnInvites: false,
      action: 'delete',
      strikes: 1
    },

    profanity: {
      enabled: true,
      words: [],             // lista extra; defaults embutidos
      action: 'delete',
      strikes: 1
    },

    caps: {
      enabled: true,
      minLength: 10,         // ignora mensagens curtas
      maxCapsPercent: 70,    // % de letras maiusculas
      action: 'delete',
      strikes: 1
    },

    zalgo: {
      enabled: true,
      action: 'delete',
      strikes: 1
    },

    emojiSpam: {
      enabled: true,
      maxEmojis: 12,         // emojis/custom por mensagem
      action: 'delete',
      strikes: 1
    },

    attachments: {
      enabled: true,
      blockedExtensions: [], // ex: ['.exe', '.scr']
      maxSizeMb: 25,
      action: 'delete',
      strikes: 1
    },

    phishing: {
      enabled: true,         // dominios conhecidos de golpe + padroes de scam
      action: 'delete',
      strikes: 2
    },

    newAccount: {
      enabled: true,
      maxAgeDays: 7,         // conta mais nova que isso ao entrar
      action: 'timeout',     // timeout | kick | none
      durationMs: 3600000
    }
  },

  // -------- SEGURANCA --------
  security: {
    antiRaid: {
      enabled: true,
      joins: 10,             // entradas em...
      windowSec: 10,         // ...esta janela => raid
      action: 'lockdown',    // lockdown | quarantine | none
      lockdownMs: 300000     // 5 min de lockdown automatico
    },
    antiNuke: {
      enabled: true,
      channelDeletes: 3,     // delecoes de canal em...
      roleDeletes: 3,        // delecoes de cargo em...
      memberBans: 3,         // bans em massa em...
      memberKicks: 5,        // kicks em massa em...
      windowSec: 10,         // ...esta janela => nuke
      action: 'quarantine',  // quarantine | kick | ban
      autoRevert: true       // true = ao detectar nuke, restaura o servidor do último backup
    },
    backup: {
      enabled: true,         // snapshots automáticos da estrutura do servidor
      intervalMin: 30,       // a cada quantos minutos gera um snapshot sozinho
      keepCount: 5,          // quantos snapshots guarda (mais recente primeiro)
      autoRestore: true,     // alias legível do autoRevert (ambos precisam estar true)
      restoreBans: true,     // no restore, desbane quem foi banido após o snapshot
      cleanExtra: true       // no restore, apaga canais/cargos criados pelo atacante
    },
    blacklist: []            // IDs de usuarios banidos automaticamente ao entrar
  },

  // -------- SISTEMA DE STRIKES (escalonamento) --------
  // Warns acumulam strikes. Ao atingir o limite, a acao acontece sozinha.
  strikes: {
    timeoutAt: 3,            // strikes => timeout
    kickAt: 5,               // strikes => kick
    banAt: 7,                // strikes => ban
    timeoutDurationMs: 600000
  },

  // -------- LOGGING --------
  logging: {
    messageDeletes: true,
    messageEdits: true,
    memberJoins: true,
    memberLeaves: true,
    memberRoles: true,
    voice: false
  }
};