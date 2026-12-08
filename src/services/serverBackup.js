// PingHost | Moderação — Sistema de backup/restauração do servidor (anti-raid/anti-nuke)
// Ideia: snapshots periódicos da estrutura (cargos + canais + configs + bans).
// Se um nuke destruir o servidor, o bot recria tudo como estava no último snapshot.
//
// Arquivo: data/backups/<guildId>.json -> { snapshots: [ ... ] }

const fs = require('fs');
const path = require('path');
const {
  ChannelType,
  PermissionFlagsBits,
  OverwriteType
} = require('discord.js');
const settings = require('./settings');
const logger = require('./logger');
const logStore = require('./logStore');
const { COLORS, timeAgo } = require('../utils/constants');

const BACKUPS_DIR = path.join(__dirname, '..', '..', 'data', 'backups');

function ensureDir() {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function filePath(guildId) {
  return path.join(BACKUPS_DIR, `${guildId}.json`);
}

function readAll(guildId) {
  ensureDir();
  try {
    const raw = fs.readFileSync(filePath(guildId), 'utf8');
    const data = JSON.parse(raw);
    if (Array.isArray(data.snapshots)) return data;
    return { snapshots: [] };
  } catch {
    return { snapshots: [] };
  }
}

function writeAll(guildId, data) {
  ensureDir();
  const file = filePath(guildId);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function backupConfig(guildId) {
  const cfg = settings.get(guildId);
  return (
    (cfg.security && cfg.security.backup) || {
      enabled: true,
      intervalMin: 30,
      keepCount: 5,
      autoRestore: true,
      restoreBans: true,
      cleanExtra: true
    }
  );
}

// ---------------- SNAPSHOT ----------------

function serializeRole(role) {
  return {
    id: role.id,
    name: role.name,
    color: role.color,
    hoist: role.hoist,
    mentionable: role.mentionable,
    permissions: role.permissions ? role.permissions.bitfield.toString() : '0',
    position: role.position,
    managed: !!role.managed,
    icon: role.icon || null,
    unicodeEmoji: role.unicodeEmoji || null
  };
}

// Threads (tópicos) aparecem no guild.channels.cache mas não têm
// permissionOverwrites — e nem faz sentido restaurá-las. São ignoradas.
function isThreadChannel(ch) {
  if (!ch) return false;
  if (typeof ch.isThread === 'function') {
    try { return !!ch.isThread(); } catch { return false; }
  }
  return (
    ch.type === ChannelType.PublicThread ||
    ch.type === ChannelType.PrivateThread ||
    ch.type === ChannelType.AnnouncementThread
  );
}

function serializeChannel(ch) {
  const rawOverwrites = ch.permissionOverwrites ? [...ch.permissionOverwrites.cache.values()] : [];
  const overwrites = rawOverwrites.map((o) => ({
    id: o.id,
    type: o.type,
    allow: o.allow ? o.allow.bitfield.toString() : '0',
    deny: o.deny ? o.deny.bitfield.toString() : '0'
  }));
  return {
    id: ch.id,
    name: ch.name,
    type: ch.type,
    topic: ch.topic || null,
    nsfw: !!ch.nsfw,
    rateLimitPerUser: ch.rateLimitPerUser || 0,
    bitrate: ch.bitrate || null,
    userLimit: ch.userLimit || null,
    rtcRegion: ch.rtcRegion || null,
    videoQualityMode: ch.videoQualityMode ?? null,
    position: ch.position ?? 0,
    parentId: ch.parentId || null,
    parentName: ch.parent ? ch.parent.name : null,
    defaultAutoArchiveDuration: ch.defaultAutoArchiveDuration ?? null,
    defaultThreadRateLimitPerUser: ch.defaultThreadRateLimitPerUser ?? null,
    availableTags: Array.isArray(ch.availableTags) ? ch.availableTags.map((t) => ({ ...t })) : null,
    defaultForumLayout: ch.defaultForumLayout ?? null,
    overwrites
  };
}

async function createSnapshot(guild, reason = 'manual') {
  if (!guild) throw new Error('Guild inválida.');
  await guild.roles.fetch().catch(() => null);
  await guild.channels.fetch().catch(() => null);

  let bans = [];
  try {
    const banList = await guild.bans.fetch();
    bans = [...banList.values()].map((b) => ({ userId: b.user.id, reason: b.reason || null }));
  } catch {
    bans = [];
  }

  const snap = {
    id: `${Date.now()}`,
    createdAt: Date.now(),
    reason,
    guildId: guild.id,
    guildName: guild.name,
    memberCount: guild.memberCount,
    guild: {
      name: guild.name,
      verificationLevel: guild.verificationLevel,
      explicitContentFilter: guild.explicitContentFilter,
      defaultMessageNotifications: guild.defaultMessageNotifications,
      afkTimeout: guild.afkTimeout,
      premiumProgressBarEnabled: guild.premiumProgressBarEnabled ?? null
    },
    roles: [...guild.roles.cache.values()]
      .sort((a, b) => a.position - b.position)
      .map(serializeRole),
    channels: [...guild.channels.cache.values()]
      .filter((c) => !isThreadChannel(c))
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(serializeChannel),
    bans
  };

  const cfg = backupConfig(guild.id);
  const keep = Math.max(1, Math.min(20, cfg.keepCount || 5));
  const all = readAll(guild.id);
  all.snapshots.push(snap);
  while (all.snapshots.length > keep) all.snapshots.shift();
  writeAll(guild.id, all);

  logStore.add('backup', guild, {
    snapshotId: snap.id,
    reason,
    roles: snap.roles.length,
    channels: snap.channels.length,
    bans: bans.length
  });

  return snap;
}

function listSnapshots(guildId) {
  return readAll(guildId).snapshots.slice().reverse(); // mais recente primeiro
}

function getSnapshot(guildId, ref) {
  const all = readAll(guildId).snapshots;
  if (all.length === 0) return null;
  if (!ref || ref === 'latest' || ref === 'ultimo') return all[all.length - 1];
  // por índice (0 = mais recente) ou por id
  if (/^\d+$/.test(String(ref))) {
    const idx = parseInt(ref, 10);
    const reversed = all.slice().reverse();
    if (idx >= 0 && idx < reversed.length) return reversed[idx];
    const byId = all.find((s) => s.id === String(ref));
    return byId || null;
  }
  return all.find((s) => s.id === String(ref)) || null;
}

// ---------------- RESTORE ----------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function translateOverwrites(overwrites, roleMap) {
  const out = [];
  for (const o of overwrites || []) {
    let targetId = o.id;
    if (roleMap.has(o.id)) targetId = roleMap.get(o.id);
    // se era cargo deletado sem mapeamento, pula
    if (o.type === OverwriteType.Role && !roleMap.has(o.id) && targetId === o.id) {
      // pode ser @everyone ou cargo ainda existente — mantém
    }
    out.push({
      id: targetId,
      type: o.type,
      allow: BigInt(o.allow || '0'),
      deny: BigInt(o.deny || '0')
    });
  }
  return out;
}

async function restoreSnapshot(guild, snapshot, { restoreBans = true, cleanExtra = true, onProgress = null } = {}) {
  if (!guild || !snapshot) throw new Error('Guild ou snapshot inválido.');
  const progress = onProgress || (() => {});
  const report = {
    snapshotId: snapshot.id,
    snapshotAt: snapshot.createdAt,
    rolesCreated: 0,
    rolesRestored: 0,
    channelsCreated: 0,
    channelsRestored: 0,
    channelsDeleted: 0,
    rolesDeleted: 0,
    unbanned: 0,
    errors: []
  };

  await guild.roles.fetch().catch(() => null);
  await guild.channels.fetch().catch(() => null);

  const me = guild.members.me;
  if (!me) throw new Error('Bot não está no servidor.');

  // ---- 1) CARGOS ----
  progress('Restaurando cargos...');
  const roleMap = new Map(); // oldId -> newId (inclui os que já existem)
  const everyoneId = guild.id;
  roleMap.set(everyoneId, everyoneId);
  // garante que o snapshot tenha @everyone
  for (const s of snapshot.roles) {
    if (s.id === snapshot.guildId || s.name === '@everyone') {
      roleMap.set(s.id, everyoneId);
    }
  }

  const sortedRoles = [...snapshot.roles]
    .filter((r) => r.id !== snapshot.guildId && r.name !== '@everyone' && !r.managed)
    .sort((a, b) => a.position - b.position);

  for (const s of sortedRoles) {
    try {
      let role = guild.roles.cache.get(s.id);
      if (!role) {
        role = guild.roles.cache.find((r) => r.name === s.name && !r.managed);
      }
      if (!role) {
        if (me.permissions.has(PermissionFlagsBits.ManageRoles)) {
          role = await guild.roles.create({
            name: s.name,
            color: s.color || 0,
            hoist: !!s.hoist,
            mentionable: !!s.mentionable,
            permissions: BigInt(s.permissions || '0'),
            reason: '[Anti-nuke] Restauração automática de backup'
          });
          report.rolesCreated++;
        } else {
          report.errors.push(`Sem permissão para criar cargo "${s.name}"`);
          continue;
        }
      } else {
        if (role.editable) {
          await role.edit({
            name: s.name,
            color: s.color || 0,
            hoist: !!s.hoist,
            mentionable: !!s.mentionable,
            permissions: BigInt(s.permissions || '0'),
            reason: '[Anti-nuke] Restauração automática de backup'
          }).catch((e) => { report.errors.push(`Cargo "${s.name}": ${e.message}`); });
          report.rolesRestored++;
        } else {
          report.errors.push(`Sem hierarquia para editar cargo "${s.name}"`);
        }
      }
      if (role) roleMap.set(s.id, role.id);
      await sleep(300);
    } catch (e) {
      report.errors.push(`Cargo "${s.name}": ${e.message}`);
    }
  }

  // reposiciona cargos (do menor para o maior)
  try {
    const positioned = sortedRoles
      .map((s) => ({ snap: s, id: roleMap.get(s.id) }))
      .filter((x) => x.id && guild.roles.cache.has(x.id))
      .sort((a, b) => a.snap.position - b.snap.position);
    if (positioned.length > 0 && me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await guild.roles.setPositions(positioned.map((x) => ({ role: x.id, position: x.snap.position }))).catch(() => {});
    }
  } catch { /* ignora */ }

  // remove cargos extras criados pelo atacante (nunca mexe em managed/bot nem no próprio bot)
  if (cleanExtra) {
    const snapIds = new Set(snapshot.roles.map((r) => r.id));
    const snapNames = new Set(snapshot.roles.map((r) => r.name));
    for (const role of [...guild.roles.cache.values()]) {
      try {
        if (role.id === guild.id || role.managed) continue;
        if (snapIds.has(role.id) || snapNames.has(role.name)) continue;
        if (!role.editable) continue;
        // não deleta cargos de membros da staff atual acima do bot? editable já garante hierarquia
        await role.delete('[Anti-nuke] Cargo extra pós-ataque removido na restauração').catch(() => {});
        report.rolesDeleted++;
        await sleep(300);
      } catch { /* ignora */ }
    }
  }

  // ---- 2) CANAIS (categorias primeiro) ----
  progress('Restaurando canais...');
  await guild.channels.fetch().catch(() => null);

  const idToNew = new Map(); // oldChannelId -> newChannel
  const byType = (t) => snapshot.channels.filter((c) => c.type === t);
  const ordered = [
    ...byType(ChannelType.GuildCategory),
    ...snapshot.channels.filter((c) => c.type !== ChannelType.GuildCategory)
  ];

  const findExisting = (s) => {
    let ch = guild.channels.cache.get(s.id);
    if (ch) return ch;
    // match por nome+tipo (+categoria)
    const candidates = [...guild.channels.cache.values()].filter(
      (c) => c.name === s.name && c.type === s.type
    );
    if (candidates.length === 1) return candidates[0];
    if (candidates.length > 1 && s.parentName) {
      return candidates.find((c) => c.parent && c.parent.name === s.parentName) || candidates[0];
    }
    return candidates[0] || null;
  };

  for (const s of ordered) {
    try {
      const existing = findExisting(s);
      if (existing) {
        idToNew.set(s.id, existing);
        // restaura configs básicas + overwrites
        const overwrites = translateOverwrites(s.overwrites, roleMap);
        const editData = { permissionOverwrites: overwrites };
        if (s.topic !== null && 'topic' in existing) editData.topic = s.topic;
        if (typeof s.nsfw === 'boolean' && 'nsfw' in existing) editData.nsfw = s.nsfw;
        if (s.rateLimitPerUser && 'rateLimitPerUser' in existing) editData.rateLimitPerUser = s.rateLimitPerUser;
        if (s.bitrate && 'bitrate' in existing) editData.bitrate = s.bitrate;
        if (s.userLimit !== null && 'userLimit' in existing) editData.userLimit = s.userLimit;
        if (s.rtcRegion !== undefined && 'rtcRegion' in existing) editData.rtcRegion = s.rtcRegion;
        if (s.defaultAutoArchiveDuration && 'defaultAutoArchiveDuration' in existing) {
          editData.defaultAutoArchiveDuration = s.defaultAutoArchiveDuration;
        }
        await existing.edit({ ...editData, reason: '[Anti-nuke] Restauração automática de backup' }).catch((e) => {
          report.errors.push(`Canal "#${s.name}": ${e.message}`);
        });
        report.channelsRestored++;
      } else {
        // recria
        if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) {
          report.errors.push(`Sem permissão para recriar canal "#${s.name}"`);
          continue;
        }
        const overwrites = translateOverwrites(s.overwrites, roleMap);
        let parent = null;
        if (s.parentId) {
          const mappedParent = idToNew.get(s.parentId);
          if (mappedParent) parent = mappedParent.id;
          else {
            const parentByName = guild.channels.cache.find(
              (c) => c.type === ChannelType.GuildCategory && c.name === s.parentName
            );
            if (parentByName) parent = parentByName.id;
          }
        }
        const createData = { name: s.name, type: s.type, permissionOverwrites: overwrites, reason: '[Anti-nuke] Restauração automática de backup' };
        if (parent && s.type !== ChannelType.GuildCategory) createData.parent = parent;
        if (s.topic && (s.type === ChannelType.GuildText || s.type === ChannelType.GuildAnnouncement || s.type === ChannelType.GuildForum || s.type === ChannelType.GuildMedia)) createData.topic = s.topic;
        if (typeof s.nsfw === 'boolean' && (s.type === ChannelType.GuildText || s.type === ChannelType.GuildAnnouncement || s.type === ChannelType.GuildForum || s.type === ChannelType.GuildMedia)) createData.nsfw = s.nsfw;
        if (s.rateLimitPerUser) createData.rateLimitPerUser = s.rateLimitPerUser;
        if (s.bitrate && (s.type === ChannelType.GuildVoice || s.type === ChannelType.GuildStageVoice)) createData.bitrate = s.bitrate;
        if (s.userLimit && (s.type === ChannelType.GuildVoice || s.type === ChannelType.GuildStageVoice)) createData.userLimit = s.userLimit;
        if (s.rtcRegion && (s.type === ChannelType.GuildVoice || s.type === ChannelType.GuildStageVoice)) createData.rtcRegion = s.rtcRegion;
        if (s.defaultAutoArchiveDuration) createData.defaultAutoArchiveDuration = s.defaultAutoArchiveDuration;

        const created = await guild.channels.create(createData);
        idToNew.set(s.id, created);
        report.channelsCreated++;
        await sleep(400);
      }
    } catch (e) {
      report.errors.push(`Canal "#${s.name}": ${e.message}`);
    }
  }

  // reposiciona canais dentro de cada grupo (sem categoria / por categoria)
  try {
    for (const s of ordered) {
      const ch = idToNew.get(s.id);
      if (!ch) continue;
      if (ch.position !== s.position) {
        await ch.setPosition(s.position).catch(() => {});
        await sleep(200);
      }
    }
  } catch { /* ignora */ }

  // remove canais-spam criados pelo atacante
  // (comparação tolerante à categoria: o parent pode ter sido remapeado no restore)
  if (cleanExtra) {
    const snapIds = new Set(snapshot.channels.map((c) => c.id));
    const snapKeys = new Set(snapshot.channels.map((c) => `${c.type}:${c.name}:${c.parentName || ''}`));
    const snapLooseKeys = new Set(snapshot.channels.map((c) => `${c.type}:${c.name}`));
    for (const ch of [...guild.channels.cache.values()]) {
      try {
        if (isThreadChannel(ch)) continue; // nunca apaga tópicos
        if (snapIds.has(ch.id)) continue;
        const key = `${ch.type}:${ch.name}:${ch.parent ? ch.parent.name : ''}`;
        if (snapKeys.has(key)) continue;
        if (snapLooseKeys.has(`${ch.type}:${ch.name}`)) continue;
        if (!ch.deletable) continue;
        // nunca apaga o canal onde o restore foi pedido? não temos essa info aqui — mantém se tiver mensagens recentes? simples: apaga
        await ch.delete('[Anti-nuke] Canal extra pós-ataque removido na restauração').catch(() => {});
        report.channelsDeleted++;
        await sleep(300);
      } catch { /* ignora */ }
    }
  }

  // ---- 3) BANS: desbane quem foi banido depois do snapshot ----
  if (restoreBans) {
    progress('Revertendo bans em massa...');
    try {
      const currentBans = await guild.bans.fetch().catch(() => null);
      if (currentBans && me.permissions.has(PermissionFlagsBits.BanMembers)) {
        const wasBanned = new Set((snapshot.bans || []).map((b) => b.userId));
        for (const [userId, ban] of currentBans) {
          if (!wasBanned.has(userId)) {
            try {
              await guild.members.unban(userId, '[Anti-nuke] Ban pós-ataque revertido (backup)');
              report.unbanned++;
              await sleep(400);
            } catch (e) {
              report.errors.push(`Unban ${userId}: ${e.message}`);
            }
          }
        }
      }
    } catch { /* ignora */ }
  }

  await logger.modLog(guild.client, guild, {
    title: '♻️ SERVIDOR RESTAURADO DE BACKUP',
    color: COLORS.SUCCESS,
    fields: [
      { name: 'Snapshot', value: `<t:${Math.floor(snapshot.createdAt / 1000)}:F> (${timeAgo(snapshot.createdAt)})`, inline: false },
      { name: 'Cargos criados', value: String(report.rolesCreated), inline: true },
      { name: 'Cargos atualizados', value: String(report.rolesRestored), inline: true },
      { name: 'Cargos extras removidos', value: String(report.rolesDeleted), inline: true },
      { name: 'Canais criados', value: String(report.channelsCreated), inline: true },
      { name: 'Canais atualizados', value: String(report.channelsRestored), inline: true },
      { name: 'Canais extras removidos', value: String(report.channelsDeleted), inline: true },
      { name: 'Desbanidos', value: String(report.unbanned), inline: true },
      report.errors.length > 0
        ? { name: `Erros (${report.errors.length})`, value: report.errors.slice(0, 10).join('\n').slice(0, 1000) }
        : null
    ],
    footer: 'PingHost | Moderação - Backup'
  }).catch(() => {});

  logStore.add('backupRestore', guild, { ...report });

  return report;
}

// ---------------- AUTO-BACKUP ----------------

let schedulerStarted = false;

function startAutoBackup(client, { intervalMs = 5 * 60000 } = {}) {
  if (schedulerStarted) return;
  schedulerStarted = true;

  async function run(reason) {
    for (const guild of client.guilds.cache.values()) {
      try {
        const cfg = backupConfig(guild.id);
        if (cfg.enabled === false) continue;
        await createSnapshot(guild, reason);
      } catch (e) {
        console.error(`[Backup] Falha em ${guild.id}:`, e.message);
      }
      await sleep(1000);
    }
  }

  // primeiro snapshot logo após ficar online (com delay p/ cache carregar)
  setTimeout(() => run('auto-startup').catch(() => {}), 30000).unref?.();
  setInterval(() => run('auto').catch(() => {}), intervalMs).unref?.();
  console.log('[Backup] Auto-backup iniciado.');
}

module.exports = {
  createSnapshot,
  listSnapshots,
  getSnapshot,
  restoreSnapshot,
  backupConfig,
  startAutoBackup
};
