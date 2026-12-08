const { SlashCommandBuilder } = require('discord.js');
const settings = require('../../services/settings');

const ROLES = {
  mod: { path: 'modRoleId', label: 'cargo de moderador' },
  admin: { path: 'adminRoleId', label: 'cargo de administrador' },
  verified: { path: 'verifiedRoleId', label: 'cargo de verificado' },
  quarantine: { path: 'quarantineRoleId', label: 'cargo de quarentena' }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setrole')
    .setDescription('Define um cargo importante para o bot')
    .addStringOption((o) =>
      o
        .setName('tipo')
        .setDescription('Qual cargo')
        .addChoices(
          { name: 'Moderador', value: 'mod' },
          { name: 'Administrador', value: 'admin' },
          { name: 'Verificado (apos verificacao)', value: 'verified' },
          { name: 'Quarentena', value: 'quarantine' }
        )
        .setRequired(true)
    )
    .addRoleOption((o) => o.setName('cargo').setDescription('O cargo').setRequired(true)),

  async execute(interaction) {
    const type = interaction.options.getString('tipo');
    const role = interaction.options.getRole('cargo');
    const t = ROLES[type];
    settings.set(interaction.guild.id, t.path, role.id);
    await interaction.reply({ content: `✅ ${t.label} definido como ${role}.`, ephemeral: true });
  }
};