const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const settings = require('../../services/settings');
const { COLORS } = require('../../utils/constants');

function bool(v) { return v ? '✅' : '❌'; }
function chan(client, id) { return id ? `<#${id}>` : 'não definido'; }
function role(guild, id) { return id ? `<@&${id}>` : 'não definido'; }

module.exports = {
  data: new SlashCommandBuilder()
    .setName('settings')
    .setDescription('Mostra a configuracao atual do PingHost | Moderação no servidor'),

  async execute(interaction) {
    const config = settings.get(interaction.guild.id);
    const a = config.automod;
    const s = config.security;

    const embed = new EmbedBuilder()
      .setColor(COLORS.INFO)
      .setTitle('⚙️ Configuracao do PingHost | Moderação')
      .setDescription('Use `/config` para alterar valores.')
      .addFields(
        {
          name: '🔧 Canais / Cargos',
          value: [
            `Log de eventos: ${chan(interaction.client, config.logChannelId)}`,
            `Log de moderação: ${chan(interaction.client, config.modLogChannelId)}`,
            `Auto-delete: ${chan(interaction.client, config.autoDeleteChannelId)}`,
            `Cargo de moderador: ${role(interaction.guild, config.modRoleId)}`,
            `Cargo de admin: ${role(interaction.guild, config.adminRoleId)}`,
            `Cargo verificado: ${role(interaction.guild, config.verifiedRoleId)}`,
            `Cargo de quarentena: ${role(interaction.guild, config.quarantineRoleId)}`
          ].join('\n'),
          inline: false
        },
        {
          name: '🛡️ Automod',
          value: [
            `Anti-spam ${bool(a.spam.enabled)} (${a.spam.maxMessages} msg/${a.spam.windowSec}s)`,
            `Mentions ${bool(a.mentions.enabled)} (${a.mentions.maxMentions})`,
            `Links ${bool(a.links.enabled)}`,
            `Convites ${bool(a.invites.enabled)}`,
            `Palavrões ${bool(a.profanity.enabled)}`,
            `Maiúsculas ${bool(a.caps.enabled)} (${a.caps.maxCapsPercent}%)`,
            `Zalgo ${bool(a.zalgo.enabled)}`,
            `Emoji spam ${bool(a.emojiSpam.enabled)} (${a.emojiSpam.maxEmojis})`,
            `Anexos ${bool(a.attachments.enabled)}`,
            `Phishing ${bool(a.phishing.enabled)}`,
            `Conta nova ${bool(a.newAccount.enabled)} (<${a.newAccount.maxAgeDays}d)`
          ].join('\n'),
          inline: false
        },
        {
          name: '🚨 Segurança',
          value: [
            `Anti-raid ${bool(s.antiRaid.enabled)} (${s.antiRaid.joins} entradas/${s.antiRaid.windowSec}s → ${s.antiRaid.action})`,
            `Anti-nuke ${bool(s.antiNuke.enabled)} (${s.antiNuke.channelDeletes} canais, ${s.antiNuke.roleDeletes} roles, ${s.antiNuke.memberBans} bans/${s.antiNuke.windowSec}s → ${s.antiNuke.action})`,
            `Verificação ${bool(config.verification.enabled)}`,
            `Blacklist: ${(s.blacklist || []).length} IDs`
          ].join('\n'),
          inline: false
        },
        {
          name: '⚡ Sistema de strikes',
          value: `Timeout em ${config.strikes.timeoutAt} | Kick em ${config.strikes.kickAt} | Ban em ${config.strikes.banAt}`,
          inline: false
        }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
};