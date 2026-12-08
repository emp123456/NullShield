const { SlashCommandBuilder } = require('discord.js');
const settings = require('../../services/settings');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Comando generico de configuracao (lista de valores editaveis)'),

  async execute(interaction) {
    const config = settings.get(interaction.guild.id);
    await interaction.reply({
      content: [
        '⚙️ **Configuracao** — veja tudo com `/settings`.',
        '',
        'Comandos de configuracao disponiveis:',
        '- `/setlog` — canal de logs de eventos e de moderacao',
        '- `/autodelete` — canal onde todas as mensagens sao apagadas automaticamente',
        '- `/setrole` — cargos de mod, admin, verificado e quarentena',
        '- `/sensitivity` — ajusta limites/limiares (maior = menos sensivel)',
        '- `/toggle` — liga/desliga modulos',
        '- `/verify` — ativa verificacao por botao',
        '- `/lockdown`, `/raidmode` — resposta rapida a incidentes'
      ].join('\n'),
      ephemeral: true
    });
  }
};