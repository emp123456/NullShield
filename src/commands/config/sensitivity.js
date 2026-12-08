const { SlashCommandBuilder } = require('discord.js');
const settings = require('../../services/settings');

// Ajusta limites numericos importantes via caminho "ponto".
const PATHS = {
  'spam max msgs': { path: 'automod.spam.maxMessages', label: 'Maximo de mensagens (anti-spam)' },
  'spam janela (s)': { path: 'automod.spam.windowSec', label: 'Janela de tempo do anti-spam (segundos)' },
  'mentions max': { path: 'automod.mentions.maxMentions', label: 'Maximo de mencoes por mensagem' },
  'caps %': { path: 'automod.caps.maxCapsPercent', label: 'Percentual maximo de maiusculas' },
  'emojis max': { path: 'automod.emojiSpam.maxEmojis', label: 'Maximo de emojis por mensagem' },
  'raid entradas': { path: 'security.antiRaid.joins', label: 'Entradas para considerar raid' },
  'raid janela (s)': { path: 'security.antiRaid.windowSec', label: 'Janela do anti-raid (segundos)' },
  'nuke canais': { path: 'security.antiNuke.channelDeletes', label: 'Delecoes de canal para anti-nuke' },
  'nuke roles': { path: 'security.antiNuke.roleDeletes', label: 'Delecoes de cargo para anti-nuke' },
  'nuke bans': { path: 'security.antiNuke.memberBans', label: 'Bans para anti-nuke' },
  'backup intervalo (min)': { path: 'security.backup.intervalMin', label: 'Intervalo do backup automático (minutos)' },
  'backup quantidade': { path: 'security.backup.keepCount', label: 'Quantos snapshots guardar' },
  'strike timeout': { path: 'strikes.timeoutAt', label: 'Strikes p/ timeout automatico' },
  'strike kick': { path: 'strikes.kickAt', label: 'Strikes p/ kick automatico' },
  'strike ban': { path: 'strikes.banAt', label: 'Strikes p/ ban automatico' }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sensitivity')
    .setDescription('Ajusta a sensibilidade das automacoes (maior = menos sensivel)')
    .addStringOption((o) =>
      o
        .setName('alvo')
        .setDescription('O que ajustar')
        .addChoices(...Object.entries(PATHS).map(([name, v]) => ({ name: v.label, value: name })))
        .setRequired(true)
    )
    .addIntegerOption((o) => o.setName('valor').setDescription('Novo valor').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getString('alvo');
    const value = interaction.options.getInteger('valor');
    const t = PATHS[target];
    if (!t || value < 1 || value > 100000) {
      return interaction.reply({ content: 'Valor invalido.', ephemeral: true });
    }
    settings.set(interaction.guild.id, t.path, value);
    await interaction.reply({ content: `✅ ${t.label} definido para **${value}**.`, ephemeral: true });
  }
};