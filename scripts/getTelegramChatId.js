require('dotenv').config({ quiet: true });

async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('Isi TELEGRAM_BOT_TOKEN di .env terlebih dahulu.');

  const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(result.description || 'Gagal mengambil update Telegram.');

  const chats = new Map();
  for (const update of result.result || []) {
    const message = update.message || update.edited_message;
    if (message && message.chat) chats.set(String(message.chat.id), message.chat);
  }

  if (!chats.size) {
    console.log('Belum ada chat yang ditemukan. Buka bot di Telegram, tekan Start atau kirim /start, lalu jalankan perintah ini lagi.');
    return;
  }

  console.log('Chat ID yang ditemukan:');
  for (const [id, chat] of chats) {
    console.log(`- ${id} (${chat.type || 'chat'}${chat.username ? ', @' + chat.username : ''})`);
  }
  console.log('Masukkan Chat ID akun admin ke TELEGRAM_CHAT_ID di file .env.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
