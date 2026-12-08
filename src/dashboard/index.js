// Dashboard web do PingHost | Moderação
// Inicia junto com o bot (porta configurada em DASHBOARD_PORT, default 3000).
// Requer DASHBOARD_PASSWORD no .env. Sem senha, o dashboard fica desativado.
const crypto = require('crypto');
const path = require('path');
const express = require('express');
const settings = require('../services/settings');
const logStore = require('../services/logStore');
const cases = require('../services/cases');
const antiRaid = require('../automod/antiRaid');

const PASSWORD = process.env.DASHBOARD_PASSWORD || '';
const PORT = parseInt(process.env.DASHBOARD_PORT || '3000', 10);
const sessions = new Map(); // token -> expiry

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ----- Autenticacao simples por cookie -----
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isAuthed(req) {
  const token = parseCookies(req).dash_session;
  if (!token || !sessions.has(token)) return false;
  if (sessions.get(token) < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function requireAuth(req, res, next) {
  if (!PASSWORD) return res.status(503).json({ error: 'Dashboard desativado (DASHBOARD_PASSWORD nao configurado)' });
  if (!isAuthed(req)) return res.status(401).json({ error: 'Nao autenticado' });
  next();
}

app.post('/api/login', (req, res) => {
  if (!PASSWORD) return res.status(503).json({ error: 'Dashboard desativado' });
  if (req.body && req.body.password === PASSWORD) {
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, Date.now() + 12 * 3600000);
    res.setHeader('Set-Cookie', `dash_session=${token}; HttpOnly; Path=/; Max-Age=43200`);
    return res.json({ ok: true });
  }
  res.status(401).json({ error: 'Senha incorreta' });
});

app.post('/api/logout', (req, res) => {
  const token = parseCookies(req).dash_session;
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', 'dash_session=; HttpOnly; Path=/; Max-Age=0');
  res.json({ ok: true });
});

// ----- Estado do bot -----
app.get('/api/status', (req, res) => {
  const client = app.get('client');
  res.json({
    authenticated: isAuthed(req),
    passwordSet: !!PASSWORD,
    online: !!client && client.isReady(),
    tag: client && client.user ? client.user.tag : null,
    guilds: client ? client.guilds.cache.size : 0,
    members: client ? client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0) : 0,
    uptime: process.uptime() * 1000,
    version: require('../../package.json').version,
    lockdownActive: antiRaid.isLockedDown((client && client.guilds.cache.first() || {}).id || '')
  });
});

// ----- Guilds -----
app.get('/api/guilds', requireAuth, (req, res) => {
  const client = app.get('client');
  const guilds = client
    ? client.guilds.cache.map((g) => ({ id: g.id, name: g.name, memberCount: g.memberCount }))
    : [];
  res.json(guilds);
});

// ----- Opcoes de canais e cargos para a config -----
app.get('/api/guilds/:id/options', requireAuth, async (req, res) => {
  const client = app.get('client');
  const guild = client ? client.guilds.cache.get(req.params.id) : null;
  if (!guild) return res.status(404).json({ error: 'Guild nao encontrada' });
  const channels = guild.channels.cache
    .filter((c) => c.isTextBased() && !c.isThread())
    .map((c) => ({ id: c.id, name: `#${c.name}`, parent: c.parent && c.parent.name }));
  const roles = guild.roles.cache
    .filter((r) => r.id !== guild.id && r.name !== '@everyone')
    .map((r) => ({ id: r.id, name: r.name, position: r.position }))
    .sort((a, b) => b.position - a.position);
  res.json({ channels, roles });
});

// ----- Configuracao -----
app.get('/api/guilds/:id/config', requireAuth, (req, res) => {
  res.json(settings.get(req.params.id));
});

app.post('/api/guilds/:id/config', requireAuth, (req, res) => {
  const current = settings.get(req.params.id);
  const patch = req.body || {};
  const merged = require('../utils/store').deepMerge(current, patch);
  settings.save(req.params.id, merged);
  res.json({ ok: true, config: merged });
});

// ----- Logs em memoria -----
app.get('/api/guilds/:id/logs', requireAuth, (req, res) => {
  const { type, limit } = req.query;
  res.json(logStore.recent({ type: type || null, guildId: req.params.id, limit: parseInt(limit || '100', 10) }));
});

app.get('/api/guilds/:id/cases', requireAuth, (req, res) => {
  const userId = req.query.user;
  res.json(cases.getCases(req.params.id, userId || null).slice(-200).reverse());
});

// ----- Acao de lockdown remoto -----
app.post('/api/guilds/:id/lockdown', requireAuth, async (req, res) => {
  const client = app.get('client');
  const guild = client ? client.guilds.cache.get(req.params.id) : null;
  if (!guild) return res.status(404).json({ error: 'Guild nao encontrada' });
  const action = req.body && req.body.action;
  if (action === 'on') {
    if (antiRaid.isLockedDown(guild.id)) return res.json({ ok: true, state: 'already_on' });
    const channels = await antiRaid.enableLockdown(guild, { reason: 'Lockdown via dashboard' });
    return res.json({ ok: true, state: 'on', channels: channels.length });
  }
  if (action === 'off') {
    const released = await antiRaid.disableLockdown(guild);
    return res.json({ ok: true, state: 'off', released });
  }
  res.status(400).json({ error: 'Acao invalida (use on|off)' });
});

function start(client) {
  if (!PASSWORD) {
    console.log('[Dashboard] Desativado - defina DASHBOARD_PASSWORD no .env para ativar');
    return null;
  }
  app.set('client', client);
  return app.listen(PORT, () => {
    console.log(`[Dashboard] Online em http://localhost:${PORT} (senha definida)`);
  });
}

module.exports = { start };