// Entrada de membro: anti-raid, blacklist, verificacao, log de entrada
const settings = require('../services/settings');
const logger = require('../services/logger');
const logStore = require('../services/logStore');
const antiRaid = require('../automod/antiRaid');
const { EmbedBuilder } = require('discord.js');
const { COLORS } = require('../utils/constants');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    const guild = member.guild;
    const config = settings.get(guild.id);

    // Blacklist: banir imediatamente IDs conhecidos
    const blacklist = (config.security && config.security.blacklist) || [];
    if (blacklist.includes(member.id)) {
      await member.ban({ reason: '[Blacklist] ID banido automaticamente' }).catch(() => {});
      return;
    }

    // Anti-raid + gate de conta nova
    await antiRaid.handleMemberAdd(member);

    // Log de entrada
    logStore.add('memberJoin', guild, {
      userId: member.id,
      userTag: member.user.tag,
      accountAgeDays: Math.floor((Date.now() - member.user.createdTimestamp) / 86400000),
      memberCount: guild.memberCount
    });

    if (config.logging && config.logging.memberJoins) {
      const embed = new EmbedBuilder()
        .setColor(COLORS.SUCCESS)
        .setTitle('👋 Membro entrou')
        .setDescription(`${member} (\`${member.id}\`)`)
        .addFields(
          { name: 'Conta criada', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
          { name: 'Total de membros', value: String(guild.memberCount), inline: true }
        )
        .setTimestamp();
      await logger.eventLog(member.client, guild, embed);
    }

    // Verificacao por botao
    if (config.verification && config.verification.enabled) {
      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      if (member.manageable) {
        const role = config.verifiedRoleId;
        if (role && guild.roles.cache.has(role)) {
          // Remove cargo verificado se ja tiver (re-entry) e envia instrucoes
          if (member.roles.cache.has(role)) {
            await member.roles.remove(role, '[Verificacao] Reentrada').catch(() => {});
          }
        }
      }
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('verify_click').setLabel('✅ Verificar agora').setStyle(ButtonStyle.Success)
      );
      await member.send({
        content: `Bem-vindo(a) ao **${guild.name}**! Clique no botao abaixo para concluir a verificacao e obter acesso:`,
        components: [row]
      }).catch(() => {});
    }
  }
};