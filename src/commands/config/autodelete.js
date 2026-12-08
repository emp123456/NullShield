const { SlashCommandBuilder, ChannelType } = require('discord.js');
const settings = require('../../services/settings');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autodelete')
    .setDescription('Define um canal onde todas as mensagens sao apagadas automaticamente')
    .addChannelOption((o) =>
      o
        .setName('canal')
        .setDescription('Canal de auto-delete (deixe vazio para desativar)')
        .addChannelTypes(
          ChannelType.GuildText,
          ChannelType.GuildAnnouncement,
          ChannelType.GuildVoice,
          ChannelType.GuildStageVoice
        )
    ),

  async execute(interaction) {
    const channel = interaction.options.getChannel('canal');
    if (!channel) {
      settings.set(interaction.guild.id, 'autoDeleteChannelId', null);
      return interaction.reply({ content: '⛔ Auto-delete desativado.', ephemeral: true });
    }
    settings.set(interaction.guild.id, 'autoDeleteChannelId', channel.id);
    await interaction.reply({
      content: `✅ Todas as mensagens em ${channel} serao apagadas automaticamente.`,
      ephemeral: true
    });
  }
};
