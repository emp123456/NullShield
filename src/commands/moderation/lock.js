const { SlashCommandBuilder, ChannelType } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Bloqueia o envio de mensagens no canal')
    .addChannelOption((o) => o.setName('canal').setDescription('Canal a bloquear (padrao: atual)').setRequired(false))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setRequired(false)),

  async execute(interaction, ctx) {
    if (!interaction.guild) {
      return interaction.reply({ content: '❌ Este comando só pode ser usado em servidores.', ephemeral: true });
    }
    const channel = interaction.options.getChannel('canal') || interaction.channel;
    const reason = interaction.options.getString('motivo') || 'Canal bloqueado por moderador';
    if (!channel.isTextBased() || channel.type === ChannelType.GuildVoice) {
      return interaction.reply({ content: 'Este comando so funciona em canais de texto.', ephemeral: true });
    }
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false }).catch(() => {});
    await channel.send(`🔒 Canal bloqueado. ${reason}`);
    await interaction.reply({ content: `🔒 ${channel} bloqueado.`, ephemeral: true });
  }
};