require('dotenv').config();
const path = require('path');
const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const { loadFiles } = require('./utils/store');

const DEBUG = process.env.DEBUG === 'true';

if (!process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN === 'seu_token_aqui') {
  console.error('[PingHost | Moderação] DISCORD_TOKEN nao configurado. Copie .env.example para .env e coloque o token.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User, Partials.GuildMember]
});

// ---- Carrega comandos e menus de contexto ----
client.commands = new Collection();
client.contextMenus = new Collection();

for (const file of loadFiles(path.join(__dirname, 'commands'))) {
  const mod = file.module;
  const category = path.basename(file.dir);
  mod.category = category;
  if (mod.data && mod.data.name) {
    client.commands.set(mod.data.name, mod);
    if (DEBUG) console.log(`[Commands] ${mod.data.name} (${category})`);
  }
}

for (const file of loadFiles(path.join(__dirname, 'contextMenus'))) {
  const mod = file.module;
  mod.category = 'context';
  if (mod.data && mod.data.name) {
    client.contextMenus.set(mod.data.name, mod);
  }
}

// ---- Carrega eventos ----
for (const file of loadFiles(path.join(__dirname, 'events'))) {
  const mod = file.module;
  if (mod.once) client.once(mod.name, (...args) => mod.execute(...args));
  else client.on(mod.name, (...args) => mod.execute(...args));
}

client.on('error', (err) => console.error('[PingHost] Erro do cliente:', err.message));
process.on('unhandledRejection', (err) => {
  console.error('[PingHost] Rejeicao nao tratada:', err);
});

client.login(process.env.DISCORD_TOKEN);

// Dashboard web (inicia junto com o bot)
require('./dashboard').start(client);