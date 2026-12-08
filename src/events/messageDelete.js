// Log de mensagens deletadas + protecao contra adulteracao dos logs do bot
const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const botDelete = require('../services/botDelete');
const { COLORS } = require('../utils/constants');

const deletedCache = new Map(); // messageId -> content (para pegar conteudo antes da delecao)

// Se uma mensagem de log do bot foi apagada nos canais de log,
// identifica quem apagou (via audit log) e repostao automaticamente.
async function protectLogs(message) {
  const config = settings.get(message.guild.id);
  const logChannels = [config.logChannelId, config.modLogChannelId].filter(Boolean);
  if (!logChannels.includes(message.channel.id)) return;

  // So protege mensagens que SÃO do bot e que foram registradas no cache de logs.
  // (Aqui NAO pulamos bots: os logs do bot sao justamente o alvo da protecao.)
  const cached = logger.getCachedLog(message.id);
  if (!cached) return;
  logger.removeCachedLog(message.id);

  // Quem apagou? (audit log de MESSAGE_DELETE)
  let culprit = null;
  try {
    const audit = await message.guild.fetchAuditLogs({ type: AuditLogEvent.MessageDelete, limit: 5 });
    const entry = audit.entries.find((e) => e.target && e.target.id === message.id);
    if (entry) culprit = entry.executor;
  } catch {
    // sem permissao de audit log
  }

  const warning = new EmbedBuilder()
    .setColor(COLORS.RAID)
    .setTitle('🛡️ LOG REPOSICIONADO')
    .setDescription(
      `Uma mensagem de log foi apagada do canal ${message.channel}.\n` +
      (culprit ? `**Quem apagou:** ${culprit} (\`${culprit.id}\`)\n` : '**Quem apagou:** nao identificado\n') +
      'O log original foi restaurado abaixo automaticamente.'
    )
    .setTimestamp();

  const embeds = [warning, ...(cached.embeds || []).map((e) => EmbedBuilder.from(e))];

  logStore.add('logTamper', message.guild, {
    culpritId: culprit ? culprit.id : null,
    culpritTag: culprit ? culprit.tag : 'desconhecido',
    channelName: message.channel.name,
    restored: true
  });

  // Repostao via sendToChannel para que o novo log tambem fique protegido no cache
  await logger.sendToChannel(message.client, message.channel.id, {
    content: cached.content || undefined,
    embeds
  }).catch(() => {});
}

module.exports = {
  name: 'messageDelete',
  deletedCache,
  async execute(message) {
    if (!message.guild) return;

    // Protecao dos logs roda sempre (independente da config de logging)
    await protectLogs(message);

    const config = settings.get(message.guild.id);
    if (!config.logging || !config.logging.messageDeletes) return;

    // Mensagens apagadas PELO PROPRio bot (purge, automod) nao geram log aqui:
    // elas ja aparecem nos logs de limpeza/automod. Donos (server owner) sao logados normalmente.
    if (botDelete.isBotDelete(message.id)) {
      botDelete.unmark(message.id);
      return;
    }

    // Mensagens escritas pelo proprio bot nao sao logadas
    if (message.author && message.author.bot) return;

    const content = deletedCache.get(message.id) || message.content || '*sem conteudo recuperavel*';
    deletedCache.delete(message.id);

    const embed = new EmbedBuilder()
      .setColor(COLORS.WARN)
      .setTitle('🗑️ Mensagem deletada')
      .setDescription(`**Canal:** ${message.channel}\n**Autor:** ${message.author || 'desconhecido'}`)
      .addFields({ name: 'Conteudo', value: content.slice(0, 1000) || '*vazio*', inline: false })
      .setTimestamp();

    logStore.add('messageDelete', message.guild, {
      channelName: message.channel.name,
      authorId: message.author ? message.author.id : null,
      authorTag: message.author ? message.author.tag : 'desconhecido',
      content: content.slice(0, 1000)
    });

    await logger.eventLog(message.client, message.guild, embed);
  }
};