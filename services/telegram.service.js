const telegramConfig = require('../config/telegram');

const API_BASE = 'https://api.telegram.org';

async function requestTelegram(method, payload = {}) {
  if (!telegramConfig.token) throw new Error('TELEGRAM_BOT_TOKEN belum dikonfigurasi');
  const response = await fetch(`${API_BASE}/bot${telegramConfig.token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new Error(result.description || `Telegram API error (${response.status})`);
  }
  return result.result;
}

async function kirimPesan(chatId, text, extra = {}) {
  return requestTelegram('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    ...extra,
  });
}

// Notifikasi bersifat best-effort: kegagalan Telegram tidak membatalkan transaksi aplikasi.
async function notifikasiAdmin(text) {
  if (!telegramConfig.enabled) {
    console.warn('[Telegram] Notifikasi dilewati: token/chat ID belum dikonfigurasi.');
    return false;
  }
  try {
    await kirimPesan(telegramConfig.adminChatId, text);
    return true;
  } catch (error) {
    console.error('[Telegram] Gagal mengirim notifikasi:', error.message);
    return false;
  }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"]/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  })[char]);
}

module.exports = { requestTelegram, kirimPesan, notifikasiAdmin, escapeHtml };
