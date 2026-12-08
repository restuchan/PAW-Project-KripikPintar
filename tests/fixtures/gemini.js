// Contoh respons dan error Gemini. Dipakai untuk mensimulasikan layanan AI tanpa internet.
const { ApiError } = require('@google/genai');

const balasan = (teks) => ({
  text: teks,
  candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: teks }] } }],
});

module.exports = {
  balasan,
  balasanKosong: balasan(''),
  diblokirPrompt: { text: undefined, promptFeedback: { blockReason: 'SAFETY' } },
  diblokirSelesai: { text: '', candidates: [{ finishReason: 'SAFETY' }] },
  galatApi: (status, pesan = 'galat dari Gemini') => new ApiError({ message: pesan, status }),
  captionBagus:
    'Lagi cari camilan renyah dari kebun Malang? Coba Kripik Apel Malang 100 g, manis alami dan renyah di setiap gigitan. Pesan lewat WhatsApp sekarang!',
};
