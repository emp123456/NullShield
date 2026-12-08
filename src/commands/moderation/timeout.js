const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Aplica timeout (mute) em um usuario por um periodo')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a silenciar').setRequired(true))
    .addStringOption((o) => o.setName('tempo').setDescription('Duracao (ex: 10m, 1h, 1d)').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do timeout').setRequired(false)),

  async execute(interaction, ctx) {
    const target = interaction.options.getUser('usuario');
    const durationMs = ctx.parseDuration(interaction.options.getString('tempo'));
    const reason = interaction.options.getString('motivo');
    if (durationMs === null || durationMs <= 0) {
      return interaction.reply({ content: 'Formato de tempo invalido. Use ex: `10m`, `1h`, `1d`.', ephemeral: true });
    }
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (!member) return interaction.reply({ content: 'Usuario nao esta no servidor.', ephemeral: true });
    if (!mod.canModerate(interaction.member, member)) {
      return interaction.reply({ content: 'Voce nao pode silenciar este usuario (hierarquia de cargos).', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const record = await mod.timeout(interaction.client, interaction.guild, member, interaction.member, { reason, durationMs });
      await interaction.editReply({ content: `✅ ${target} silenciado por ${ctx.formatDuration(durationMs)}. Caso #${record.number}.` });
    } catch (err) {
      await interaction.editReply({ content: `❌ Falha ao aplicar timeout: ${err.message}` });
    }
  }
};