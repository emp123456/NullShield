const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../utils/store');

const CASES_DIR = path.join(DATA_DIR, 'cases');

function ensure() {
  fs.mkdirSync(CASES_DIR, { recursive: true });
}

function casesFile(guildId) {
  return path.join(CASES_DIR, `${guildId}.json`);
}

function readCases(guildId) {
  ensure();
  try {
    return JSON.parse(fs.readFileSync(casesFile(guildId), 'utf8'));
  } catch {
    return [];
  }
}

function writeCases(guildId, cases) {
  ensure();
  const file = casesFile(guildId);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cases, null, 2));
  fs.renameSync(tmp, file);
}

// Cria um caso (registro de infracao/acao) e retorna com numero sequencial
function createCase(guildId, { type, userId, moderatorId, reason, durationMs, detail }) {
  const cases = readCases(guildId);
  const number = cases.length > 0 ? cases[cases.length - 1].number + 1 : 1;
  const record = {
    number,
    type,
    userId,
    moderatorId,
    reason: reason || 'Sem motivo informado',
    durationMs: durationMs || null,
    detail: detail || null,
    timestamp: Date.now()
  };
  cases.push(record);
  writeCases(guildId, cases);
  return record;
}

function getCases(guildId, userId) {
  const cases = readCases(guildId);
  if (!userId) return cases;
  return cases.filter((c) => c.userId === userId);
}

function getCase(guildId, number) {
  return readCases(guildId).find((c) => c.number === number);
}

// Soma strikes ativos (nao expirados) de um usuario
function countActiveStrikes(guildId, userId, maxAgeMs = 30 * 86400000) {
  return getCases(guildId, userId).filter(
    (c) =>
      ['warn', 'spam', 'mention', 'link', 'invite', 'profanity', 'caps', 'zalgo', 'emoji', 'attachment', 'phishing'].includes(c.type) &&
      c.timestamp > Date.now() - maxAgeMs
  ).length;
}

function removeCase(guildId, number) {
  const cases = readCases(guildId);
  const idx = cases.findIndex((c) => c.number === number);
  if (idx === -1) return false;
  const [removed] = cases.splice(idx, 1);
  writeCases(guildId, cases);
  return removed;
}

module.exports = { createCase, getCases, getCase, countActiveStrikes, removeCase };