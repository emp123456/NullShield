// Rastreador de delecoes iniciadas PELO BOT (purge, automod).
// Quando o proprio bot apaga mensagens, o evento messageDelete e disparado;
// este modulo marca as IDs para que o log de "mensagem deletada" as ignore
// (elas ja aparecem nos logs de purge/automod).
const botDeleting = new Map(); // messageId -> timestamp

function mark(ids) {
  const now = Date.now();
  for (const id of ids) botDeleting.set(id, now);
}

function markOne(id) {
  if (id) botDeleting.set(id, Date.now());
}

function isBotDelete(id) {
  return botDeleting.has(id);
}

function unmark(id) {
  botDeleting.delete(id);
}

setInterval(() => {
  const cutoff = Date.now() - 120000;
  for (const [id, ts] of botDeleting) {
    if (ts < cutoff) botDeleting.delete(id);
  }
}, 60000).unref();

module.exports = { mark, markOne, isBotDelete, unmark };