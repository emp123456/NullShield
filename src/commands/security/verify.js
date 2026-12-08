const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const settings = require('../../services/settings');
const { COLORS } = require('../../utils/constants');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify')
    .setDescription('Configura a verificacao: ativa o sistema e envia o botao no canal atual')
    .addBooleanOption((o) => o.setName('ativar').setDescription('Ativar/desativar a exigencia de verificacao').setRequired(true)),

  async execute(interaction) {
    const enabled = interaction.options.getBoolean('ativar');
    const config = settings.get(interaction.guild.id);
    config.verification.enabled = enabled;
    settings.save(interaction.guild.id, config);

    if (!enabled) {
      return interaction.reply({ content: 'Verificacao de membros desativada.', ephemeral: true });
    }

    if (!config.verifiedRoleId) {
      return interaction.reply({
        content: '⚠️ Verificacao ativada, mas nenhum **cargo de verificado** foi definido.\nDefina com `/config role verified` e envie o botao novamente.',
        ephemeral: true
      });
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('verify_click').setLabel('✅ Confirmo que li as regras').setStyle(ButtonStyle.Success)
    );
    const embed = new EmbedBuilder()
      .setColor(COLORS.SUCCESS)
      .setTitle('Verificacao de membro')
      .setDescription(config.verification.message || 'Clique no botao abaixo para confirmar que leu as regras e obter acesso ao servidor.');

    await interaction.reply({ content: 'Sistema de verificacao ativado. Enviando o painel...', ephemeral: true });
    await interaction.channel.send({ embeds: [embed], components: [row] });
  }
};