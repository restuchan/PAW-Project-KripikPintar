import { describe, it, expect, vi } from 'vitest';

const controllerAsli = require('../../../controllers/chatController');
const { client } = require('../../../config/gemini');
const Produk = require('../../../models/produkModel');
const { PESAN } = require('../../../utils/promptGuard');
const { daftarProduk } = require('../../fixtures/produk');
const { balasan, diblokirPrompt, galatApi } = require('../../fixtures/gemini');

const bikinRes = () => ({ status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() });
const bikinReq = (message, ubah = {}) => ({
  chatInput: { message, pelanggaran: null },
  session: { user: { id: 2, username: 'pembeli', role: 'pembeli' } },
  ...ubah,
});
const mockProduk = () => vi.spyOn(Produk, 'ambilSemua').mockResolvedValue(daftarProduk);
const mockGemini = () => vi.spyOn(client.models, 'generateContent');

// controller membaca CHAT_FALLBACK saat dimuat, jadi dimuat ulang untuk menguji mode "off"
function muatControllerDenganEnv(env) {
  const jalur = require.resolve('../../../controllers/chatController.js');
  const simpan = require.cache[jalur];
  delete require.cache[jalur];
  const lama = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]));
  Object.assign(process.env, env);
  try {
    return require('../../../controllers/chatController');
  } finally {
    Object.assign(process.env, lama);
    if (simpan) require.cache[jalur] = simpan; else delete require.cache[jalur];
  }
}

describe('chatController.chat: lapis 1 (guardrail backend)', () => {
  it.each([
    ['injeksi', PESAN.injeksi],
    ['luar_topik', PESAN.luarTopik],
  ])('pelanggaran "%s" -> penolakan sopan dan Gemini TIDAK dipanggil', async (pelanggaran, pesanTolak) => {
    const gemini = mockGemini();
    const res = bikinRes();
    await controllerAsli.chat(bikinReq('apa saja', { chatInput: { message: 'apa saja', pelanggaran } }), res, vi.fn());
    expect(gemini).not.toHaveBeenCalled();
    expect(res.json.mock.calls[0][0]).toMatchObject({
      success: true,
      message: 'Permintaan dibatasi',
      data: { reply: pesanTolak, hubungiPenjual: false, sumber: 'penjaga' },
    });
    expect(console.warn).toHaveBeenCalled(); // percobaan dicatat di log server
  });
});

describe('chatController.chat: lapis 2 (Gemini)', () => {
  it('berhasil: balasan Gemini dikirim dan percakapan disimpan di sesi', async () => {
    mockProduk();
    mockGemini().mockResolvedValue(balasan('Harga Kripik Apel Rp 28.000.'));
    const req = bikinReq('Berapa harga kripik apel?');
    const res = bikinRes();
    await controllerAsli.chat(req, res, vi.fn());
    expect(res.json.mock.calls[0][0].data).toMatchObject({ reply: 'Harga Kripik Apel Rp 28.000.', sumber: 'gemini' });
    expect(req.session.chatRiwayat).toEqual([
      { role: 'user', teks: 'Berapa harga kripik apel?' },
      { role: 'model', teks: 'Harga Kripik Apel Rp 28.000.' },
    ]);
  });

  it('riwayat dibatasi 6 pesan terakhir (3 tanya-jawab)', async () => {
    mockProduk();
    mockGemini().mockResolvedValue(balasan('Jawaban baru.'));
    const lama = Array.from({ length: 6 }, (_, i) => ({ role: i % 2 ? 'model' : 'user', teks: `lama ${i}` }));
    const req = bikinReq('pertanyaan baru', { session: { user: { username: 'pembeli' }, chatRiwayat: lama } });
    await controllerAsli.chat(req, bikinRes(), vi.fn());
    expect(req.session.chatRiwayat).toHaveLength(6);
    expect(req.session.chatRiwayat[0].teks).toBe('lama 2');
    expect(req.session.chatRiwayat.at(-1).teks).toBe('Jawaban baru.');
  });

  it('jawaban hasil penjaga (mis. diblokir) TIDAK disimpan ke riwayat', async () => {
    mockProduk();
    mockGemini().mockResolvedValue(diblokirPrompt);
    const req = bikinReq('apa saja');
    const res = bikinRes();
    await controllerAsli.chat(req, res, vi.fn());
    expect(res.json.mock.calls[0][0].data.sumber).toBe('penjaga');
    expect(req.session.chatRiwayat).toBeUndefined();
  });

  it('Gemini kehabisan kuota (429) + cadangan aktif -> jawaban dari data produk', async () => {
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(429));
    const res = bikinRes();
    await controllerAsli.chat(bikinReq('Berapa harga kripik apel?'), res, vi.fn());
    const hasil = res.json.mock.calls[0][0];
    expect(hasil).toMatchObject({ success: true, message: 'AI sedang sibuk, memakai jawaban cadangan' });
    expect(hasil.data.sumber).toBe('cadangan');
    expect(hasil.data.reply).toContain('Rp 28.000');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('KUOTA'));
  });

  it('kesalahan konfigurasi (API key salah) -> error, bukan cadangan, tanpa membocorkan detail', async () => {
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(400, 'API key not valid: rahasia-123'));
    const res = bikinRes();
    await controllerAsli.chat(bikinReq('halo'), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    const hasil = res.json.mock.calls[0][0];
    expect(hasil.success).toBe(false);
    expect(hasil.message).toBe('AI belum dikonfigurasi dengan benar. Hubungi pemilik toko.');
    expect(JSON.stringify(hasil)).not.toContain('rahasia-123');
  });

  it('CHAT_FALLBACK=off: kuota habis ditampilkan sebagai error 429', async () => {
    const controller = muatControllerDenganEnv({ CHAT_FALLBACK: 'off' });
    mockProduk();
    mockGemini().mockRejectedValue(galatApi(429));
    const res = bikinRes();
    await controller.chat(bikinReq('halo'), res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json.mock.calls[0][0]).toMatchObject({ success: false, code: 429 });
  });

  it('error tak terduga (bukan dari Gemini) diteruskan ke next', async () => {
    const galat = new Error('database mati');
    vi.spyOn(Produk, 'ambilSemua').mockRejectedValue(galat);
    const next = vi.fn();
    await controllerAsli.chat(bikinReq('halo'), bikinRes(), next);
    expect(next).toHaveBeenCalledWith(galat);
  });
});

describe('chatController.reset', () => {
  it('mengosongkan riwayat percakapan di sesi', () => {
    const req = { session: { chatRiwayat: [{ role: 'user', teks: 'a' }] } };
    const res = bikinRes();
    controllerAsli.reset(req, res);
    expect(req.session.chatRiwayat).toEqual([]);
    expect(res.json.mock.calls[0][0]).toMatchObject({ success: true, message: 'Percakapan direset' });
  });
});
