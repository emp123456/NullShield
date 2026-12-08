// Gerencia todas as interacoes: slash commands, context menus e botoes
const settings = require('../services/settings');
const cases = require('../services/cases');
const { parseDuration, formatDuration, msToHuman } = require('../utils/constants');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    const ctx = {
      settings,
      cases,
      parseDuration,
      formatDuration,
      msToHuman
    };

    if (interaction.isButton()) {
      if (interaction.customId === 'verify_click') {
        await handleVerify(interaction);
      }
      return;
    }

    if (interaction.isCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command) return;
      // Ensure guild context
      if (!interaction.guild) {
        return interaction.reply({ content: '❌ Este comando só pode ser usado em servidores.', ephemeral: true });
      }
      // Permission check: apenas administradores (permissao nativa ou cargo /setrole admin)
      const config = settings.get(interaction.guild.id);
      const isAdmin = interaction.member.permissions.has('Administrator') ||
        (config.adminRoleId && interaction.member.roles.cache.has(config.adminRoleId));

      const requiresAdmin = ['moderation', 'security', 'config'].includes(command.category);
      if (requiresAdmin && !isAdmin) {
        return interaction.reply({ content: '⛔ Somente administradores podem usar este comando.', ephemeral: true });
      }
      try {
        await command.execute(interaction, ctx);
      } catch (err) {
        console.error(`[Command ${interaction.commandName}]`, err);
        const content = { content: `❌ Erro ao executar o comando: ${err.message}`, ephemeral: true };
        if (interaction.deferred || interaction.replied) await interaction.editReply(content).catch(() => {});
        else await interaction.reply(content).catch(() => {});
      }
    }
  }
};

async function handleVerify(interaction) {
  if (!interaction.guild) {
    return interaction.reply({ content: '❌ Este botão só funciona em servidores.', ephemeral: true });
  }
  const guild = interaction.guild;
  const config = settings.get(guild.id);
  const roleId = config.verifiedRoleId;
  const member = interaction.member;

  if (!roleId || !guild.roles.cache.has(roleId)) {
    return interaction.reply({ content: '⚠️ Cargo de verificado nao configurado. Fale com um admin (`/setrole verified`).', ephemeral: true });
  }
  if (member.roles.cache.has(roleId)) {
    return interaction.reply({ content: 'Voce ja esta verificado.', ephemeral: true });
  }
  try {
    await member.roles.add(roleId, '[Verificacao] Confirmou as regras');
    await interaction.reply({ content: `✅ Verificado! Bem-vindo(a) ao **${guild.name}**.`, ephemeral: true });
  } catch {
    await interaction.reply({ content: '❌ Nao foi possivel verificar. Fale com um admin.', ephemeral: true });
  }
}