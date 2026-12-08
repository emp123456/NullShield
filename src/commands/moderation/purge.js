const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Apaga mensagens do canal (filtros opcionais)')
    .addIntegerOption((o) => o.setName('quantidade').setDescription('Quantas mensagens apagar (max 100)').setMinValue(1).setMaxValue(100).setRequired(true))
    .addUserOption((o) => o.setName('usuario').setDescription('Apagar somente deste usuario').setRequired(false))
    .addStringOption((o) => o.setName('contem').setDescription('Apagar somente mensagens que contem este texto').setRequired(false))
    .addBooleanOption((o) => o.setName('bots').setDescription('Apagar somente mensagens de bots').setRequired(false)),

  async execute(interaction, ctx) {
    const amount = interaction.options.getInteger('quantidade');
    const user = interaction.options.getUser('usuario');
    const contains = interaction.options.getString('contem');
    const bots = interaction.options.getBoolean('bots') || false;

    await interaction.deferReply({ ephemeral: true });
    try {
      const { total, skipped } = await mod.purge(interaction.client, interaction.guild, interaction.channel, interaction.member, {
        amount,
        user,
        contains,
        bots
      });
      const note = skipped > 0
        ? `\n⚠️ ${skipped} mensagem(ns) não puderam ser apagadas (antigas demais, sem permissão ou já removidas).`
        : '';
      await interaction.editReply({ content: `🧹 ${total} mensagens apagadas.${note}` });
    } catch (err) {
      await interaction.editReply({ content: `❌ Falha ao apagar: ${err.message}` });
    }
  }
};