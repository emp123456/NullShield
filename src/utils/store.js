const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const GUILDS_DIR = path.join(DATA_DIR, 'guilds');

function ensureDirs() {
  fs.mkdirSync(GUILDS_DIR, { recursive: true });
}

function guildFilePath(guildId) {
  return path.join(GUILDS_DIR, `${guildId}.json`);
}

function readGuild(guildId) {
  ensureDirs();
  try {
    const raw = fs.readFileSync(guildFilePath(guildId), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeGuild(guildId, data) {
  ensureDirs();
  const file = guildFilePath(guildId);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function deepMerge(base, overlay) {
  if (overlay === null || typeof overlay !== 'object' || Array.isArray(overlay)) {
    return overlay === undefined ? base : overlay;
  }
  const out = { ...base };
  for (const key of Object.keys(overlay)) {
    if (overlay[key] === null) {
      out[key] = base && base[key] !== undefined ? base[key] : null;
    } else if (overlay[key] && typeof overlay[key] === 'object' && !Array.isArray(overlay[key])) {
      out[key] = deepMerge((base && base[key]) || {}, overlay[key]);
    } else {
      out[key] = overlay[key];
    }
  }
  return out;
}

// Carrega todos os arquivos .js dentro de um diretorio (recursivo)
function loadFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...loadFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      try {
        // eslint-disable-next-line global-require, import/no-dynamic-require
        results.push({ name: entry.name.replace('.js', ''), dir: dir, module: require(full) });
      } catch (err) {
        console.error(`[loadFiles] Erro ao carregar ${full}:`, err.message);
      }
    }
  }
  return results;
}

module.exports = {
  DATA_DIR,
  GUILDS_DIR,
  ensureDirs,
  readGuild,
  writeGuild,
  deepMerge,
  loadFiles
};