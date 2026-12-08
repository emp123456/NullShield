const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const serverBackup = require('../../services/serverBackup');
const settings = require('../../services/settings');
const { COLORS, timeAgo } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('backup')
    .setDescription('Snapshots do servidor: salva e restaura cargos/canais após um nuke')
    .addSubcommand((s) =>
      s.setName('criar').setDescription('Cria agora um snapshot do servidor (cargos, canais, bans)')
    )
    .addSubcommand((s) =>
      s
        .setName('lista')
        .setDescription('Lista os snapshots disponíveis')
    )
    .addSubcommand((s) =>
      s
        .setName('restaurar')
        .setDescription('Restaura o servidor a partir de um snapshot')
        .addIntegerOption((o) =>
          o
            .setName('snapshot')
            .setDescription('Qual snapshot (0 = mais recente). Veja em /backup lista')
            .setRequired(false)
            .setMinValue(0)
            .setMaxValue(19)
        )
        .addBooleanOption((o) =>
          o.setName('limpar_extras').setDescription('Apagar canais/cargos criados após o snapshot? (padrão: sim)').setRequired(false)
        )
    )
    .addSubcommand((s) =>
      s
        .setName('auto')
        .setDescription('Liga/desliga a restauração automática após nuke')
        .addBooleanOption((o) => o.setName('estado').setDescription('Ligado ou desligado').setRequired(true))
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;

    if (sub === 'criar') {
      await interaction.deferReply({ ephemeral: true });
      const snap = await serverBackup.createSnapshot(guild, `manual por ${interaction.user.tag}`);
      return interaction.editReply({
        content: `✅ Snapshot criado: **${snap.roles.length} cargos**, **${snap.channels.length} canais**, **${snap.bans.length} bans** registrados.`
      });
    }

    if (sub === 'lista') {
      const snaps = serverBackup.listSnapshots(guild.id);
      if (snaps.length === 0) {
        return interaction.reply({
          content: '📭 Nenhum snapshot ainda. Use `/backup criar` para gerar o primeiro (o bot também cria sozinho a cada 30 min).',
          ephemeral: true
        });
      }
      const embed = new EmbedBuilder()
        .setColor(COLORS.INFO)
        .setTitle('💾 Snapshots do servidor')
        .setDescription(
          snaps
            .map((s, i) => `**${i}** — <t:${Math.floor(s.createdAt / 1000)}:F> (${timeAgo(s.createdAt)})\n└ ${s.roles.length} cargos • ${s.channels.length} canais • ${s.bans.length} bans • _${s.reason}_`)
            .join('\n')
        )
        .setFooter({ text: 'Use /backup restaurar snapshot:<n> para voltar a um ponto' });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'restaurar') {
      const idx = interaction.options.getInteger('snapshot') ?? 0;
      const cleanExtra = interaction.options.getBoolean('limpar_extras') ?? true;
      const snapshot = serverBackup.getSnapshot(guild.id, String(idx));
      if (!snapshot) {
        return interaction.reply({ content: '❌ Snapshot não encontrado. Veja os disponíveis em `/backup lista`.', ephemeral: true });
      }
      await interaction.deferReply({ ephemeral: true });
      await interaction.editReply({
        content: `♻️ Restaurando snapshot de <t:${Math.floor(snapshot.createdAt / 1000)}:F> (${snapshot.roles.length} cargos, ${snapshot.channels.length} canais)... isso pode levar alguns minutos.`
      });
      const cfg = serverBackup.backupConfig(guild.id);
      const report = await serverBackup.restoreSnapshot(guild, snapshot, {
        restoreBans: cfg.restoreBans !== false,
        cleanExtra
      });
      return interaction.editReply({
        content:
          `✅ **Restauração concluída!**\n` +
          `• Cargos: ${report.rolesCreated} criados, ${report.rolesRestored} atualizados, ${report.rolesDeleted} extras removidos\n` +
          `• Canais: ${report.channelsCreated} criados, ${report.channelsRestored} atualizados, ${report.channelsDeleted} extras removidos\n` +
          `• Desbanidos: ${report.unbanned}` +
          (report.errors.length > 0 ? `\n⚠️ ${report.errors.length} erro(s) — veja o canal de logs.` : '')
      });
    }

    if (sub === 'auto') {
      const state = interaction.options.getBoolean('estado');
      const config = settings.get(guild.id);
      config.security = config.security || {};
      config.security.antiNuke = config.security.antiNuke || {};
      config.security.backup = config.security.backup || {};
      config.security.antiNuke.autoRevert = state;
      config.security.backup.autoRestore = state;
      config.security.backup.enabled = true;
      settings.save(guild.id, config);
      return interaction.reply({
        content: state
          ? '✅ **Restauração automática LIGADA.** Se destruírem o servidor, o bot congela tudo e restaura cargos, canais e bans do último backup.'
          : '⛔ **Restauração automática DESLIGADA.** O anti-nuke continua punindo o autor, mas não restaura mais o servidor sozinho.',
        ephemeral: true
      });
    }
  }
};
