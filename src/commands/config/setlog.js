const { SlashCommandBuilder, ChannelType } = require('discord.js');
const settings = require('../../services/settings');

const TARGETS = {
  log: { path: 'logChannelId', label: 'log de eventos' },
  modlog: { path: 'modLogChannelId', label: 'log de moderacao' }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setlog')
    .setDescription('Define o canal de logs')
    .addStringOption((o) =>
      o
        .setName('tipo')
        .setDescription('Tipo de log')
        .addChoices(
          { name: 'Eventos (mensagens, entradas, saidas)', value: 'log' },
          { name: 'Moderacao (acoes de moderadores)', value: 'modlog' }
        )
        .setRequired(true)
    )
    .addChannelOption((o) => o.setName('canal').setDescription('Canal de destino').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  async execute(interaction) {
    const type = interaction.options.getString('tipo');
    const channel = interaction.options.getChannel('canal');
    const t = TARGETS[type];
    settings.set(interaction.guild.id, t.path, channel.id);
    await interaction.reply({ content: `✅ Canal de ${t.label} definido para ${channel}.`, ephemeral: true });
  }
};