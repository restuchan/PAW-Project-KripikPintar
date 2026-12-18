const { Order, Produk, User } = require('../models');
const telegramConfig = require('../config/telegram');
const { requestTelegram, kirimPesan, escapeHtml } = require('../services/telegram.service');
const formatRupiah = require('../utils/formatRupiah');

let pollingAktif = false;
let offset = 0;

const MENU = {
  inline_keyboard: [
    [{ text: '📦 Lihat Stok', callback_data: 'stok' }, { text: '🛍️ Daftar Produk', callback_data: 'produk' }],
    [{ text: '🧾 Pesanan Terbaru', callback_data: 'pesanan' }, { text: '📊 Statistik', callback_data: 'statistik' }],
    [{ text: '❔ Bantuan', callback_data: 'help' }],
  ],
};

async function jawab(chatId, teks, withMenu = false) {
  return kirimPesan(chatId, teks, withMenu ? { reply_markup: { ...MENU } } : {});
}

async function dataStok(chatId) {
  const produk = await Produk.ambilSemua();
  if (!produk.length) return jawab(chatId, 'Belum ada produk di database.');
  const total = produk.reduce((sum, p) => sum + Number(p.stok), 0);
  const baris = produk.map((p) => {
    const status = p.stok === 0 ? '❌ Habis' : p.stok < 15 ? '⚠️ Menipis' : '✅ Tersedia';
    return `${status} <b>${escapeHtml(p.nama)}</b>\\n   Stok: ${p.stok}`;
  });
  return jawab(chatId, `📦 <b>INFORMASI STOK KRIPIKPINTAR</b>\\n\\n${baris.join('\\n\\n')}\\n\\nTotal produk: ${produk.length}\\nTotal unit stok: ${total}`);
}

async function dataProduk(chatId) {
  const produk = await Produk.ambilSemua();
  if (!produk.length) return jawab(chatId, 'Belum ada produk di database.');
  const baris = produk.slice(0, 15).map((p, i) =>
    `${i + 1}. <b>${escapeHtml(p.nama)}</b>\\n   ${formatRupiah(p.harga)} · Stok ${p.stok}`
  );
  return jawab(chatId, `🛍️ <b>DAFTAR PRODUK</b>\\n\\n${baris.join('\\n\\n')}${produk.length > 15 ? '\\n\\nMenampilkan 15 dari ' + produk.length + ' produk.' : ''}`);
}

async function dataPesanan(chatId) {
  const pesanan = await Order.findAll({ order: [['createdAt', 'DESC']], limit: 7 });
  if (!pesanan.length) return jawab(chatId, '🧾 Belum ada permintaan pesanan.');
  const baris = pesanan.map((p) => {
    const detail = p.items.map((i) => `${escapeHtml(i.nama)} × ${i.qty}`).join(', ');
    return `<b>${escapeHtml(p.kode)}</b>\\n${escapeHtml(p.namaPelanggan)} · ${formatRupiah(p.total)}\\n${detail}\\nStatus: ${escapeHtml(p.status)}`;
  });
  return jawab(chatId, `🧾 <b>7 PESANAN TERBARU</b>\\n\\n${baris.join('\\n\\n')}`);
}

async function dataStatistik(chatId) {
  const [jumlahProduk, jumlahPesanan, jumlahPembeli, produk] = await Promise.all([
    Produk.count(), Order.count(), User.count({ where: { role: 'pembeli' } }),
    Produk.findAll({ attributes: ['stok'] }),
  ]);
  const totalStok = produk.reduce((sum, p) => sum + Number(p.stok), 0);
  const stokMenipis = produk.filter((p) => p.stok > 0 && p.stok < 15).length;
  const stokHabis = produk.filter((p) => p.stok === 0).length;
  return jawab(chatId,
    `📊 <b>STATISTIK KRIPIKPINTAR</b>\\n\\n🛍️ Total produk: ${jumlahProduk}\\n📦 Total unit stok: ${totalStok}\\n` +
    `⚠️ Produk stok menipis: ${stokMenipis}\\n❌ Produk stok habis: ${stokHabis}\\n` +
    `🧾 Total permintaan pesanan: ${jumlahPesanan}\\n👥 Total akun pembeli: ${jumlahPembeli}`
  );
}

async function prosesAksi(chatId, aksi) {
  switch (aksi) {
    case 'stok': return dataStok(chatId);
    case 'produk': return dataProduk(chatId);
    case 'pesanan': return dataPesanan(chatId);
    case 'statistik': return dataStatistik(chatId);
    case 'help':
    case 'start':
    case 'menu':
      return jawab(chatId,
        '👋 <b>KripikPintar Admin Bot</b>\\n\\nGunakan tombol menu atau command berikut:\\n' +
        '/stok — melihat stok produk\\n/produk — daftar produk dan harga\\n' +
        '/pesanan — 7 permintaan pesanan terbaru\\n/statistik — ringkasan aplikasi\\n/help — bantuan',
        true
      );
    default: return jawab(chatId, 'Command tidak dikenali. Ketik /help untuk melihat menu.', true);
  }
}

async function tanganiUpdate(update) {
  if (update.callback_query) {
    const callback = update.callback_query;
    const chatId = callback.message && callback.message.chat && String(callback.message.chat.id);
    if (chatId !== String(telegramConfig.adminChatId)) {
      await requestTelegram('answerCallbackQuery', { callback_query_id: callback.id, text: 'Akses ditolak.' });
      return;
    }
    await requestTelegram('answerCallbackQuery', { callback_query_id: callback.id });
    return prosesAksi(chatId, callback.data);
  }
  const message = update.message;
  if (!message || !message.chat || typeof message.text !== 'string') return;
  const chatId = String(message.chat.id);
  if (chatId !== String(telegramConfig.adminChatId)) {
    return jawab(chatId, '⛔ Bot ini hanya dapat digunakan oleh admin yang terdaftar.');
  }
  const teks = message.text.trim();
  const command = teks.split(/\\s+/)[0].split('@')[0].toLowerCase();
  const aliases = { '/start': 'start', '/help': 'help', '/menu': 'menu', '/stok': 'stok', '/produk': 'produk', '/pesanan': 'pesanan', '/statistik': 'statistik' };
  const aksi = aliases[command] || null;
  if (!aksi) return jawab(chatId, 'Command tidak dikenali. Ketik /help untuk melihat menu.', true);
  return prosesAksi(chatId, aksi);
}

async function mulaiPolling() {
  if (!telegramConfig.enabled) {
    console.log('[Telegram] Bot tidak dijalankan: isi TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID di .env.');
    return;
  }
  if (pollingAktif) return;
  pollingAktif = true;
  console.log('[Telegram] Long Polling dimulai.');
  try { await requestTelegram('deleteWebhook', { drop_pending_updates: false }); }
  catch (error) { console.error('[Telegram] Gagal menyiapkan polling:', error.message); }
  while (pollingAktif) {
    try {
      const updates = await requestTelegram('getUpdates', {
        offset, timeout: 25, allowed_updates: ['message', 'callback_query'],
      });
      for (const update of updates) {
        offset = update.update_id + 1;
        try { await tanganiUpdate(update); }
        catch (error) { console.error('[Telegram] Gagal memproses update:', error.message); }
      }
    } catch (error) {
      console.error('[Telegram] Polling error:', error.message);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

function hentikanPolling() { pollingAktif = false; }
module.exports = { mulaiPolling, hentikanPolling };
