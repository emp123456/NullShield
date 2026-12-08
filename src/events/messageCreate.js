// Dispara o pipeline de automod em toda mensagem e cacheia conteudo p/ logs de delecao
const settings = require('../services/settings');
const botDelete = require('../services/botDelete');
const automod = require('../automod');
const { deletedCache } = require('./messageDelete');

module.exports = {
  name: 'messageCreate',
  async execute(message) {
    if (message.author.bot) return;
    if (!message.guild) return;

    // Canal de auto-delete: apaga TODA mensagem enviada ali, sem avisos/logs.
    // A delecao e marcada como "do bot" para nao gerar log de "mensagem deletada".
    const config = settings.get(message.guild.id);
    if (config.autoDeleteChannelId && message.channel.id === config.autoDeleteChannelId) {
      botDelete.markOne(message.id);
      await message.delete().catch(() => {});
      return;
    }

    deletedCache.set(message.id, message.content || '');
    setTimeout(() => deletedCache.delete(message.id), 300000).unref();

    await automod.handleMessage(message);
  }
};
