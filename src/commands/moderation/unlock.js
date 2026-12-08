const { SlashCommandBuilder, ChannelType } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Libera o envio de mensagens no canal')
    .addChannelOption((o) => o.setName('canal').setDescription('Canal a liberar (padrao: atual)').setRequired(false)),

  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({ content: '❌ Este comando só pode ser usado em servidores.', ephemeral: true });
    }
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    if (!channel.isTextBased() || channel.type === ChannelType.GuildVoice) {
      return interaction.reply({ content: 'Este comando so funciona em canais de texto.', ephemeral: true });
    }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null }).catch(() => {});
    await channel.send('🔓 Canal liberado.');
    await interaction.reply({ content: `🔓 ${channel} liberado.`, ephemeral: true });
  }
};