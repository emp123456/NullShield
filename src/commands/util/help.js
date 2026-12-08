const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { COLORS } = require('../../utils/constants');

const CATEGORIES = {
  moderation: {
    label: '🛠️ Moderacao',
    commands: [
      ['/ban', 'Bane um usuario (com duracao opcional)'],
      ['/kick', 'Expulsa um usuario'],
      ['/timeout', 'Aplica timeout temporario'],
      ['/warn', 'Aplica advertencia (strike)'],
      ['/unwarn', 'Remove uma advertencia'],
      ['/unban', 'Desbane um usuario'],
      ['/purge', 'Apaga mensagens com filtros'],
      ['/history', 'Historico de infracao'],
      ['/case', 'Detalhes de um caso'],
      ['/lock /unlock', 'Bloqueia/libera canal'],
      ['/slowmode', 'Modo lento do canal']
    ]
  },
  security: {
    label: '🚨 Seguranca',
    commands: [
      ['/lockdown', 'Congela o servidor inteiro'],
      ['/raidmode', 'Modo raid manual'],
      ['/quarantine', 'Isola um usuario (remove cargos)'],
      ['/verify', 'Sistema de verificacao por botao']
    ]
  },
  config: {
    label: '⚙️ Configuracao',
    commands: [
      ['/settings', 'Ver configuracao completa'],
      ['/setlog', 'Define canal de logs'],
      ['/autodelete', 'Canal que apaga todas as mensagens automaticamente'],
      ['/setrole', 'Define cargos do bot'],
      ['/sensitivity', 'Ajusta sensibilidade'],
      ['/toggle', 'Liga/desliga modulos'],
      ['/config', 'Ajuda de configuracao']
    ]
  }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Lista todos os comandos do PingHost | Moderação'),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle('🛡️ PingHost | Moderação — Comandos')
      .setDescription('Bot de moderacao automatica e seguranca para Discord.\nAutomod, anti-raid, anti-nuke, sistema de strikes e logs.')
      .setFooter({ text: 'Use /settings para ver a configuracao do servidor' });

    for (const cat of Object.values(CATEGORIES)) {
      embed.addFields({
        name: cat.label,
        value: cat.commands.map(([cmd, desc]) => `**${cmd}** — ${desc}`).join('\n'),
        inline: false
      });
    }

    await interaction.reply({ embeds: [embed] });
  }
};