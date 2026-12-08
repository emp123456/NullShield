// Log de mensagens editadas
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const { EmbedBuilder } = require('discord.js');
const { COLORS } = require('../utils/constants');

module.exports = {
  name: 'messageUpdate',
  async execute(oldMessage, newMessage) {
    if (!newMessage.guild) return;
    if (newMessage.author && newMessage.author.bot) return;
    const config = settings.get(newMessage.guild.id);
    if (!config.logging || !config.logging.messageEdits) return;
    if (!oldMessage.content || oldMessage.content === newMessage.content) return;

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle('✏️ Mensagem editada')
      .setDescription(`**Canal:** ${newMessage.channel}\n**Autor:** ${newMessage.author}`)
      .addFields(
        { name: 'Antes', value: oldMessage.content.slice(0, 1000) || '*vazio*', inline: false },
        { name: 'Depois', value: newMessage.content.slice(0, 1000) || '*vazio*', inline: false }
      )
      .setTimestamp();

    logStore.add('messageEdit', newMessage.guild, {
      channelName: newMessage.channel.name,
      authorId: newMessage.author ? newMessage.author.id : null,
      authorTag: newMessage.author ? newMessage.author.tag : 'desconhecido',
      before: oldMessage.content.slice(0, 1000),
      after: newMessage.content.slice(0, 1000)
    });

    await logger.eventLog(newMessage.client, newMessage.guild, embed);
  }
};