const { SlashCommandBuilder } = require('discord.js');
const mod = require('../../services/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bane um usuario do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuario a banir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do ban').setRequired(false))
    .addStringOption((o) => o.setName('tempo').setDescription('Duracao (ex: 1d, 6h). Vazio = permanente').setRequired(false))
    .addIntegerOption((o) => o.setName('apagar').setDescription('Apagar mensagens dos ultimos N dias (0-7)').setMinValue(0).setMaxValue(7).setRequired(false)),

  async execute(interaction, ctx) {
    const target = interaction.options.getUser('usuario');
    const reason = interaction.options.getString('motivo');
    const durationStr = interaction.options.getString('tempo');
    const deleteDays = interaction.options.getInteger('apagar') || 0;
    const durationMs = durationStr ? ctx.parseDuration(durationStr) : null;
    if (durationStr && durationMs === null) {
      return interaction.reply({ content: 'Formato de tempo invalido. Use ex: `1d`, `6h`, `30m`.', ephemeral: true });
    }
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    if (member && !mod.canModerate(interaction.member, member)) {
      return interaction.reply({ content: 'Voce nao pode banir este usuario (hierarquia de cargos).', ephemeral: true });
    }
    await interaction.deferReply({ ephemeral: true });
    try {
      const record = await mod.ban(interaction.client, interaction.guild, target, interaction.member, {
        reason,
        deleteDays,
        durationMs
      });
      await interaction.editReply({
        content: `✅ ${target} banido${durationMs ? ` por ${ctx.formatDuration(durationMs)}` : ' permanentemente'}. Caso #${record.number}.`
      });
    } catch (err) {
      await interaction.editReply({ content: `❌ Falha ao banir: ${err.message}` });
    }
  }
};