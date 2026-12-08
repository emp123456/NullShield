const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Verifica a latencia do bot'),

  async execute(interaction) {
    const sent = await interaction.reply({ content: 'Pong!', fetchReply: true });
    const roundtrip = sent.createdTimestamp - interaction.createdTimestamp;
    await interaction.editReply({
      content: `🏓 Pong!\n**Latencia:** ${roundtrip}ms\n**API:** ${Math.round(interaction.client.ws.ping)}ms`
    });
  }
};