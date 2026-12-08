const { SlashCommandBuilder } = require('discord.js');
const settings = require('../../services/settings');

const MODULES = {
  automod: 'automod.enabled',
  spam: 'automod.spam.enabled',
  mentions: 'automod.mentions.enabled',
  links: 'automod.links.enabled',
  invites: 'automod.invites.enabled',
  profanity: 'automod.profanity.enabled',
  caps: 'automod.caps.enabled',
  zalgo: 'automod.zalgo.enabled',
  emojispam: 'automod.emojiSpam.enabled',
  attachments: 'automod.attachments.enabled',
  phishing: 'automod.phishing.enabled',
  newaccount: 'automod.newAccount.enabled',
  antiraid: 'security.antiRaid.enabled',
  antinuke: 'security.antiNuke.enabled',
  autorevert: 'security.antiNuke.autoRevert',
  backup: 'security.backup.enabled'
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('toggle')
    .setDescription('Liga/desliga um modulo de automacao')
    .addStringOption((o) =>
      o
        .setName('modulo')
        .setDescription('Modulo')
        .addChoices(
          { name: 'Automod (todos os filtros)', value: 'automod' },
          { name: 'Anti-spam', value: 'spam' },
          { name: 'Mentions excessivas', value: 'mentions' },
          { name: 'Links', value: 'links' },
          { name: 'Convites', value: 'invites' },
          { name: 'Palavroes', value: 'profanity' },
          { name: 'Maiusculas', value: 'caps' },
          { name: 'Zalgo', value: 'zalgo' },
          { name: 'Emoji spam', value: 'emojispam' },
          { name: 'Anexos', value: 'attachments' },
          { name: 'Phishing', value: 'phishing' },
          { name: 'Conta nova', value: 'newaccount' },
          { name: 'Anti-raid', value: 'antiraid' },
          { name: 'Anti-nuke', value: 'antinuke' },
          { name: 'Restauração automática pós-nuke', value: 'autorevert' },
          { name: 'Backups automáticos', value: 'backup' }
        )
        .setRequired(true)
    )
    .addBooleanOption((o) => o.setName('estado').setDescription('Ligado ou desligado').setRequired(true)),

  async execute(interaction) {
    const module = interaction.options.getString('modulo');
    const state = interaction.options.getBoolean('estado');
    const path = MODULES[module];
    if (!path) return interaction.reply({ content: 'Modulo invalido.', ephemeral: true });
    settings.set(interaction.guild.id, path, state);
    // auto-restauração tem flag dupla (antiNuke.autoRevert + backup.autoRestore): mantém sincronizadas
    if (module === 'autorevert') {
      settings.set(interaction.guild.id, 'security.backup.autoRestore', state);
      settings.set(interaction.guild.id, 'security.backup.enabled', true);
    }
    await interaction.reply({ content: `${state ? '✅' : '⛔'} Modulo **${module}** ${state ? 'ligado' : 'desligado'}.`, ephemeral: true });
  }
};