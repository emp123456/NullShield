// Bot online: loga e registra comandos
const serverBackup = require('../services/serverBackup');

module.exports = {
  name: 'clientReady',
  once: true,
  async execute(client) {
    console.log(`[PingHost | Moderação] Logado como ${client.user.tag} (${client.user.id})`);
    console.log(`[PingHost | Moderação] Servidores: ${client.guilds.cache.size}`);

    const commands = [];
    for (const [, cmd] of client.commands) {
      if (cmd.data) commands.push(cmd.data);
    }
    if (client.contextMenus) {
      for (const [, cmd] of client.contextMenus) {
        if (cmd.data) commands.push(cmd.data);
      }
    }

    try {
      const guildId = process.env.GUILD_ID;
      if (guildId) {
        const guild = client.guilds.cache.get(guildId);
        if (guild) {
          await guild.commands.set(commands);
          console.log(`[PingHost | Moderação] Comandos registrados em guild ${guild.name} (${commands.length})`);
        }
      } else {
        await client.application.commands.set(commands);
        console.log(`[PingHost | Moderação] Comandos registrados globalmente (${commands.length})`);
      }
    } catch (err) {
      console.error('[PingHost | Moderação] Falha ao registrar comandos:', err.message);
    }

    if (client.user) {
      try {
        await client.user.setActivity(`/help | protegendo ${client.guilds.cache.size} servidores`);
      } catch {
        // setActivity pode nao retornar promessa em algumas versoes
      }
    }

    // Snapshots automáticos do servidor (base do anti-raid com restauração)
    try {
      const intervalMin = parseInt(process.env.BACKUP_INTERVAL_MIN || '30', 10);
      serverBackup.startAutoBackup(client, { intervalMs: Math.max(5, intervalMin) * 60000 });
    } catch (err) {
      console.error('[Backup] Falha ao iniciar auto-backup:', err.message);
    }
  }
};